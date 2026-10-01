import React, { useState, useEffect, useRef } from "react";

import Loader from "../../components/Loader";
import { GetAlbumData } from "../../GlobalFunctions/GetAlbumData";
import "../../assets/css/bagprint/albumprint.css";

// Convert an image URL to a base64 data: URI. This is the key fix: it means
// html2canvas never has to fetch/decode a cross-origin image itself while
// snapshotting the DOM (that fetch racing with the snapshot is what causes
// the "empty on first try" PDF). If the fetch fails for any reason (CORS
// blocked, offline, mixed-content, timeout) we fall back to the raw URL so
// nothing ever throws — the image just behaves like a normal <img src>.
const toDataUrl = (url, timeoutMs = 8000) =>
  new Promise((resolve) => {
    if (!url) return resolve("");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    fetch(url, { mode: "cors", signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`bad response ${res.status}`);
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise((res) => {
            const reader = new FileReader();
            reader.onloadend = () => res(reader.result);
            reader.onerror = () => res(url);
            reader.readAsDataURL(blob);
          })
      )
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(url); // fall back to the original URL
      });
  });

const waitForImages = (container) => {
  const imgs = Array.from(container?.querySelectorAll("img") || []);
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve();
          img.onload = resolve;
          img.onerror = resolve; // don't block the PDF on a broken image
          // safety net in case neither event fires
          setTimeout(resolve, 4000);
        })
    )
  );
};

// Wait until the container actually has a rendered, non-zero size before
// snapshotting it. On a very first load, the CSS file can still be applying
// / layout can still be settling for a frame or two after the state update.
const waitForLayout = (container, timeoutMs = 3000) =>
  new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      if (container && container.offsetHeight > 0 && container.offsetWidth > 0) {
        return resolve();
      }
      if (Date.now() - start > timeoutMs) return resolve(); // don't hang forever
      requestAnimationFrame(check);
    };
    check();
  });

function DesignPdf({ queries, headers }) {
  const [data, setData] = useState([]);
  const [headerdata, setHeaderdata] = useState([]);
  const [loaded, setLoaded] = useState(false); // API response has arrived
  const [imagesReady, setImagesReady] = useState(false); // all images converted
  const pdfRef = useRef(null);
  const downloadedRef = useRef(false);

  const bannerSrc = headerdata[0]?.PrintLogo || "";

  const titleText = queries?.companyname + "Design List For :";
  const datefilter =
    queries?.fromdate && queries?.todate ? (
      <>
        Design Created Between : <b>{queries.fromdate}</b> and <b>{queries.todate}</b>
      </>
    ) : queries?.fromdate ? (
      <>
        Design Created From : <b>{queries.fromdate}</b>
      </>
    ) : queries?.todate ? (
      <>
        Design Created Up To : <b>{queries.todate}</b>
      </>
    ) : null;
  const subTitleText = queries?.manufacturer || "ALL MANUFACTURERS";
  const fileName = `PDF_REPORT${Date.now()}`;

  // ───────── Fetch data ─────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        const allDatas = await GetAlbumData(queries, "designpdf");
        setData(allDatas?.rd || []);
        setHeaderdata(allDatas?.rd1 || []);
      } catch (error) {
        console.log(error);
      } finally {
        setLoaded(true);
      }
    };
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ───────── Pre-convert every image to base64 once the API responds ─────────
  useEffect(() => {
    if (!loaded || imagesReady) return;

    let cancelled = false;

    const convert = async () => {
      const [banner, rows] = await Promise.all([
        toDataUrl(headerdata[0]?.PrintLogo),
        Promise.all(
          data.map(async (item) => ({
            ...item,
            img_url_resolved: item?.img_url ? await toDataUrl(item.img_url) : "",
          }))
        ),
      ]);

      if (cancelled) return;

      setHeaderdata((prev) =>
        prev?.length ? [{ ...prev[0], PrintLogo: banner }] : prev
      );
      setData(rows);
      setImagesReady(true);
    };

    convert();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  // ───────── Silent PDF download (html2pdf.js) ─────────
  const handleDownloadPdf = async () => {
    try {
      await waitForLayout(pdfRef.current);
      await waitForImages(pdfRef.current);

      if (document.fonts?.ready) {
        await document.fonts.ready;
      }

      // force the browser to actually paint before we capture it
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );

      window.scrollTo(0, 0);

      const opt = {
        margin: 5,
        filename: `${fileName}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, allowTaint: true, scrollY: 0 },
        jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
        pagebreak: { mode: ["css", "legacy"], avoid: "tr" },
      };

      const html2pdf = (await import("html2pdf.js")).default;

      // Warm-up pass: the very first html2canvas snapshot on a page can
      // come out blank because base64 images / fonts / layout haven't
      // finished rasterizing into paint yet, even though the DOM already
      // "looks" ready. We render once and throw the result away — this is
      // exactly what a manual second click was doing. The second, real
      // render is then reliably correct.
      await html2pdf().set(opt).from(pdfRef.current).toCanvas();
      await new Promise((resolve) => setTimeout(resolve, 150));

      await html2pdf().set(opt).from(pdfRef.current).save();
    } catch (error) {
      console.log("PDF Error:", error);
    }
  };

  // ───────── Auto download — only once images are actually ready ─────────
  useEffect(() => {
    if (!imagesReady || downloadedRef.current) return;

    downloadedRef.current = true;
    const timer = setTimeout(() => {
      handleDownloadPdf();
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagesReady]);

  if (!loaded || !imagesReady) return <Loader />;

  // ═════════════════════ PDF (excel-style table, exported via html2pdf.js) ═════════════════════
  const th = {
    border: "1px solid black",
    padding: "4px",
    textAlign: "center",
    fontWeight: "bold",
  };
  const td = {
    border: "1px solid black",
    padding: "4px",
    textAlign: "center",
  };

  return (
    <div className="container mt-4">
      <button className="btn btn-danger px-2 py-1 fs-5" onClick={handleDownloadPdf}>
        Download as PDF
      </button>

      <div ref={pdfRef}>
        <table id="design-table-to-pdf" style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            <tr>
              <td colSpan={7} style={{ height: "200px", verticalAlign: "middle" }}>
                {bannerSrc && <img src={bannerSrc} alt="banner" width={200} height={200} />}
              </td>
              <td
                colSpan={6}
                style={{ textAlign: "right", verticalAlign: "middle", fontSize: "16px" }}
              >
                {titleText} <b>{subTitleText}</b>
                <br />
                {datefilter}
              </td>
            </tr>
            <tr>
              <th style={th}>SrNo</th>
              <th style={th}>Design#</th>
              <th style={th}>Category</th>
              <th style={th}>Sub Category</th>
              <th style={th}>Lab</th>
              <th style={th}>Act.Gross Wt</th>
              <th style={th}>Metal</th>
              <th style={th}>Diam Pcs</th>
              <th style={th}>Diam Ctw</th>
              <th style={th}>Diam Quality</th>
              <th style={th}>Diam Color</th>
              <th style={th}>CS Pcs</th>
              <th style={th}>CS Ctw</th>
            </tr>
            {data?.map((item, index) => (
              <tr key={item?.id ?? index}>
                <td style={td}>{item?.SrNo}</td>
                <td style={td}>{item?.designno}</td>
                <td style={td}>{item?.categoryname}</td>
                <td style={td}>{item?.subcategoryname}</td>
                <td style={td}>{item?.labname}</td>
                <td style={td}>{Number(item?.ActualGrossweight || 0).toFixed(3)}</td>
                <td style={td}>{item?.metal}</td>
                <td style={td}>{item?.diamondpcs}</td>
                <td style={td}>{Number(item?.diamondctw || 0).toFixed(3)}</td>
                <td style={td}>{item?.quality}</td>
                <td style={td}>{item?.colorname}</td>
                <td style={td}>{item?.stonepcs}</td>
                <td style={td}>{Number(item?.stonectw || 0).toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default DesignPdf;