// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBmb3JtYXQgQw==&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */
const num = (v) => Number(v) || 0;
const f3 = (v) => num(v).toFixed(3);
const f2 = (v) => num(v).toFixed(2);

const box = { border: '1px solid black', verticalAlign: 'middle' }; // cell border
const bold = { ...box, fontWeight: 'bold' };                        // bold cell with border

// same shape + quality + color + size  => one row (pcs & weight are added)
const mergeStones = (list) => {
  const out = [];
  list.forEach((a) => {
    const key = `${a.ShapeName}|${a.QualityName}|${a.Colorname}|${a.SizeName}|${a.CustomSize}`;
    const found = out.find((x) => x.key === key);
    if (found) {
      found.Wt += num(a.Wt);
      found.Pcs += num(a.Pcs);
    } else {
      out.push({ key, ...a, Wt: num(a.Wt), Pcs: num(a.Pcs) });
    }
  });
  return out;
};

/* ------------------------------------------------------------------ */
/* build one object per job (a group job = main job + child jobs)      */
/* ------------------------------------------------------------------ */
const buildJobs = (resultArray, sizeMap) => {
  const groups = [];

  // 1) group jobs
  resultArray.forEach((e) => {
    const isChild = e.GroupJob && e.GroupJob !== e.SrJobno;
    const main = isChild && groups.find((g) => g.main.SrJobno === e.GroupJob);
    if (main) main.children.push(e);
    else groups.push({ main: e, children: [] });
  });

  // 2) one object per group
  return groups.map((g, index) => {
    const all = [g.main, ...g.children];
    const sum = (fn) => all.reduce((s, x) => s + num(fn(x)), 0);

    const dias = mergeStones(all.flatMap((x) => x.diamonds || []));
    const stones = mergeStones(
      all.flatMap((x) => (x.colorstone || []).filter((c) => c.MasterManagement_DiamondStoneTypeid === 2))
    );

    // stone rows : diamonds first, then colour stones
    // type / shape / quality are left blank when same as the row above
    let prev = '';
    const details = [
      ...dias.map((s) => ({ type: 'Dia', s })),
      ...stones.map((s) => ({ type: 'CS', s })),
    ].map(({ type, s }) => {
      const sig = `${type}|${s.ShapeName}|${s.QualityName}|${s.Colorname}`;
      const same = sig === prev;
      prev = sig;
      if (type === 'Dia') sizeMap[s.SizeName] = (sizeMap[s.SizeName] || 0) + s.Wt;
      return {
        isDia: type === 'Dia',
        type: same ? '' : type,
        shape: same ? '' : s.ShapeName,
        quality: same ? '' : `${s.QualityName}-${s.Colorname}`,
        size: `'${s.SizeName}`,
        perCt: s.Pcs ? s.Wt / s.Pcs : 0,
        wt: s.Wt,
        pcs: s.Pcs,
      };
    });

    const primary = (g.main.metal || []).find((m) => m.IsPrimaryMetal === 1);
    const t = {
      gross: sum((x) => x.grosswt),
      net: sum((x) => x.NetWt),
      diaCt: dias.reduce((s, d) => s + d.Wt, 0),
      diaPcs: dias.reduce((s, d) => s + d.Pcs, 0),
      csPcs: stones.reduce((s, d) => s + d.Pcs, 0),
      csCts: stones.reduce((s, d) => s + d.Wt, 0),
      findingPcs: sum((x) => x.totals?.finding?.Pcs),
      diaHandling: sum((x) => x.TotalDiamondHandling),
      labour: sum((x) => num(x.MakingAmount) + num(x.totals?.diamonds?.SettingAmount) + num(x.totals?.colorstone?.SettingAmount)),
      total: sum((x) => x.TotalAmount),
    };

    return {
      sr: index + 1,
      rowSpan: Math.max(4, details.length), // minimum 4 rows per job
      job: g.main.SrJobno,
      order: `${g.main.PO ?? ''} (${g.main.lineid ?? ''})`,
      lineid: g.main.lineid,
      huid: g.main.HUID,
      img: g.main.DesignImage,
      kt: `${String(g.main.MetalPurity || '').replace(/k/i, '')}${primary?.MetalColorCode ?? ''}G`,
      size: g.main.Size,
      qty: g.main.Quantity,
      labourRate: g.main.MaKingCharge_Unit,
      details,
      t,
    };
  });
};

/* ------------------------------------------------------------------ */
/* component                                                           */
/* ------------------------------------------------------------------ */
const SaleCaratLaneExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
  const [result, setResult] = useState(null); // whole organised data (header, taxes, totals)
  const [jobs, setJobs] = useState([]);       // job wise rows
  const [grand, setGrand] = useState(null);   // final total row
  const [sizeWise, setSizeWise] = useState([]); // sieve size wise diamond weight
  const [msg, setMsg] = useState('');
  const [loader, setLoader] = useState(true);

  useEffect(() => {
    const sendData = async () => {
      try {
        const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
        if (data?.Status === '200') {
          if (!isObjectEmpty(data?.Data)) {
            loadData(data?.Data);
            setLoader(false);
          } else {
            setLoader(false);
            setMsg('Data Not Found');
          }
        } else {
          setLoader(false);
          setMsg(checkMsg(data?.Message));
        }
      } catch (error) {
        console.log(error);
      }
    };
    sendData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadData = (data) => {
    const copydata = cloneDeep(data);
    copydata.BillPrint_Json[0].address = copydata?.BillPrint_Json[0]?.Printlable?.split('\r\n');

    const datas = OrganizeDataPrint(
      copydata?.BillPrint_Json[0],
      copydata?.BillPrint_Json1,
      copydata?.BillPrint_Json2
    );

    const sizeMap = {};
    const jobList = buildJobs(datas?.resultArray ?? [], sizeMap);

    // final total = sum of all job totals
    const total = {};
    jobList.forEach((j) => Object.keys(j.t).forEach((k) => { total[k] = (total[k] || 0) + j.t[k]; }));

    setResult(datas);
    setJobs(jobList);
    setGrand(total);
    setSizeWise(Object.keys(sizeMap).sort().map((k) => ({ size: k, wt: sizeMap[k] })));

    // auto download
    setTimeout(() => {
      const button = document.getElementById('test-table-xls-button');
      if (button) button.click();
    }, 500);
  };

  const header = result?.header;

  /* bottom summary : left = weights, right = Add / Less table */
  const leftRows = [
    ['Total Diamond', f3(grand?.diaCt), true],
    ...sizeWise.map((s) => [`'${s.size}`, f3(s.wt), false]),
    ['Total Gemstone', f3(grand?.csCts), true],
  ];
  const rightRows = [
    ...(result?.allTaxes ?? []).map((tx) => ['Add', `${tx.name} ${f2(parseFloat(tx.per))} %`, f2(tx.amountInNumber)]),
    ['Less', 'Discount%', f2(result?.mainTotal?.total_discount_amount)],
    ['Less', '', f2(Math.abs(num(header?.AddLess)))],
    ['', 'Final Amount', f2(result?.finalAmount)],
  ];
  const summaryRowCount = Math.max(leftRows.length + 1, rightRows.length); // +1 for "Total Wt" row

  const heads = [
    'Elvee Job No', 'CaratLane Order#', 'Barcode', 'HUID No', 'Caratlane SKU# with Image',
    'KT/Col', 'Size/Legnht', 'Order Qty', 'Products Gross Wt', 'Metal Net Wt', 'TITANIUM Wt',
    'Stone Type', 'Stone Shape', 'Dia.Quality', 'Dia/CS Sieve size', 'Per  Dia. Carat wt.',
    'Total Dia. Carat wt', 'Dai.Pcs', 'Total CS Pcs', 'Total CS Cts', 'Other Material (Silicon wt)',
    'Meena Weight (Grams)', 'Cord Weight (Grams)', 'Black Beads Pcs', 'Black Beads Weight (Carat)',
    'Black Beads @5Rs', 'Miracle Plate Qty', 'Miracle Plate Value', 'Dia.Handling Charges', 'Hallmark',
    'GS Handling Charges', 'Cord/Meena/sentblast Charges', 'Labour per Gram/per Pcs', 'Total Labour', 'Total Sale Price',
  ];

  return (
    <>
      {loader ? (
        <Loader />
      ) : msg === '' ? (
        <div style={{ paddingBottom: '5rem' }}>
            {/* export button after the table */}
          <ReactHTMLTableToExcel
            id="test-table-xls-button"
            className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5 mt-3"
            table="table-to-xls"
            filename={`Sale_CaratLane_Excel_${header?.InvoiceNo}_${Date.now()}`}
            sheet="tablexls"
            buttonText="Download as XLS"
          />
          <div style={{ overflow: 'auto' }}>
            <table id="table-to-xls" style={{ fontFamily: 'Calibri', fontSize: 15 }}>
              <tbody>

                {/* ================= top header ================= */}
                <tr><td style={bold}>Comp :</td><td colSpan={5} style={bold}>{header?.companyname}</td></tr>
                <tr><td style={bold}>Inv #. :</td><td colSpan={5} style={bold}>{header?.InvoiceNo}</td></tr>
                <tr><td style={bold}>Dated :</td><td colSpan={5} style={bold}>{header?.EntryDate}</td></tr>
                <tr><td style={bold}>Party :</td><td colSpan={5} style={bold}>{header?.customerfirmname}</td></tr>
                <tr><td></td></tr>

                {/* ================= column heads ================= */}
                <tr>
                  <td style={{ ...bold, height: 60, textAlign: 'center' }}>Sr No</td>
                  {heads.map((h) => (
                    <td key={h} colSpan={h.startsWith('Caratlane SKU') ? 3 : 1} style={{ ...bold, textAlign: 'center' }}>{h}</td>
                  ))}
                </tr>

                {/* ================= job wise rows ================= */}
                {jobs.map((j) => (
                  <React.Fragment key={j.sr}>

                    {/* every job has "rowSpan" rows ; row 0 = job info + first stone */}
                    {Array.from({ length: j.rowSpan }).map((_, i) => {
                      const d = j.details[i]; // stone of this row (can be undefined)
                      return (
                        <tr key={i}>

                          {/* ---- job info (only first row, merged down) ---- */}
                          {i === 0 && (
                            <>
                              <td rowSpan={j.rowSpan} style={box}>{j.sr}</td>
                              <td rowSpan={j.rowSpan} style={box}>{j.job}</td>
                              <td rowSpan={j.rowSpan} style={{ ...box, textAlign: 'center', verticalAlign: 'top' }}>{j.order}</td>
                              <td rowSpan={j.rowSpan} style={{ ...box, verticalAlign: 'top' }}>{j.lineid}</td>
                              <td rowSpan={j.rowSpan} style={{ ...box, verticalAlign: 'top' }}>{j.huid}</td>
                              <td colSpan={3} rowSpan={j.rowSpan} style={{ ...box, textAlign: 'center', verticalAlign: 'top' }}>
                                <img
                                  width="60" height="60" alt=""
                                  src={j.img || header?.DefImage}
                                  onError={(e) => { e.target.onerror = null; e.target.src = header?.DefImage; }}
                                />
                              </td>
                              <td style={box}>{j.kt}</td>
                              <td style={box}>{j.size}</td>
                              <td style={box}>{j.qty}</td>
                              <td style={box}>{f3(j.t.gross)}</td>
                              <td style={box}>{f3(j.t.net)}</td>
                              <td style={box}>{f3(0)}</td>
                            </>
                          )}
                          {i !== 0 && (
                            <>
                              <td style={box}></td><td style={box}></td><td style={box}></td>
                              <td style={box}></td><td style={box}></td><td style={box}></td>
                            </>
                          )}

                          {/* ---- stone details ---- */}
                          <td style={box}>{d?.type}</td>
                          <td style={box}>{d?.shape}</td>
                          <td style={box}>{d?.quality}</td>
                          <td style={box}>{d?.size}</td>
                          <td style={box}>{d?.isDia ? f3(d.perCt) : ''}</td>
                          <td style={box}>{d?.isDia ? f3(d.wt) : ''}</td>
                          <td style={box}>{d?.isDia ? d.pcs : ''}</td>
                          <td style={box}>{d && !d.isDia ? d.pcs : ''}</td>
                          <td style={box}>{d && !d.isDia ? f3(d.wt) : ''}</td>

                          {/* ---- charges (only first row) ---- */}
                          {i === 0 ? (
                            <>
                              <td style={box}>{f3(0)}</td>
                              <td style={box}>{f3(0)}</td>
                              <td style={box}></td>
                              <td style={box}>0</td>
                              <td style={box}>{f3(0)}</td>
                              <td style={box}>{f3(0)}</td>
                              <td style={box}>{j.t.findingPcs}</td>
                              <td style={box}></td>
                              <td style={box}>{f2(j.t.diaHandling)}</td>
                              <td style={box}>{f2(0)}</td>
                              <td style={box}></td>
                              <td style={box}></td>
                              <td style={box}>{f2(j.labourRate)}</td>
                              <td style={box}>{f3(j.t.labour)}</td>
                              <td style={box}>{f2(j.t.total)}</td>
                            </>
                          ) : (
                            Array.from({ length: 15 }).map((__, k) => <td key={k} style={box}></td>)
                          )}
                        </tr>
                      );
                    })}

                    {/* ---- job total row ---- */}
                    <tr>
                      <td style={bold}></td><td style={bold}></td>
                      <td style={bold}>Total</td>
                      <td style={bold}></td><td style={bold}></td>
                      <td colSpan={3} style={bold}></td>
                      <td style={bold}></td><td style={bold}></td><td style={bold}></td>
                      <td style={bold}>{f3(j.t.gross)}</td>
                      <td style={bold}>{f3(j.t.net)}</td>
                      <td style={bold}>{f3(0)}</td>
                      <td style={bold}></td><td style={bold}></td><td style={bold}></td><td style={bold}></td><td style={bold}></td>
                      <td style={bold}>{f3(j.t.diaCt)}</td>
                      <td style={bold}>{j.t.diaPcs}</td>
                      <td style={bold}>{j.t.csPcs}</td>
                      <td style={bold}>{f3(j.t.csCts)}</td>
                      <td style={bold}>{f3(0)}</td>
                      <td style={bold}>{f3(0)}</td>
                      <td style={bold}></td>
                      <td style={bold}>0</td>
                      <td style={bold}>{f3(0)}</td>
                      <td style={bold}>{f2(0)}</td>
                      <td style={bold}>{j.t.findingPcs}</td>
                      <td style={bold}></td>
                      <td style={bold}>{f3(j.t.diaHandling)}</td>
                      <td style={bold}>{f3(0)}</td>
                      <td style={bold}></td><td style={bold}></td><td style={bold}></td>
                      <td style={bold}>{f3(j.t.labour)}</td>
                      <td style={bold}>{f3(j.t.total)}</td>
                    </tr>
                  </React.Fragment>
                ))}

                {/* ================= final total ================= */}
                {grand && (
                  <tr>
                    <td style={bold}></td><td style={bold}></td>
                    <td style={bold}>Final Total</td>
                    <td style={bold}></td><td style={bold}></td>
                    <td colSpan={3} style={bold}></td>
                    <td style={bold}></td><td style={bold}></td><td style={bold}></td>
                    <td style={bold}>{f3(grand.gross)}</td>
                    <td style={bold}>{f3(grand.net)}</td>
                    <td style={bold}>{f3(0)}</td>
                    <td style={bold}></td><td style={bold}></td><td style={bold}></td><td style={bold}></td><td style={bold}></td>
                    <td style={bold}>{f3(grand.diaCt)}</td>
                    <td style={bold}>{grand.diaPcs}</td>
                    <td style={bold}>{grand.csPcs}</td>
                    <td style={bold}>{f3(grand.csCts)}</td>
                    <td style={bold}>{f3(0)}</td>
                    <td style={bold}>{f3(0)}</td>
                    <td style={bold}></td>
                    <td style={bold}>0</td>
                    <td style={bold}>{f3(0)}</td>
                    <td style={bold}>{f2(0)}</td>
                    <td style={bold}>{grand.findingPcs}</td>
                    <td style={bold}></td>
                    <td style={bold}>{f3(grand.diaHandling)}</td>
                    <td style={bold}>{f3(0)}</td>
                    <td style={bold}></td><td style={bold}></td><td style={bold}></td>
                    <td style={bold}>{f3(grand.labour)}</td>
                    <td style={bold}>{f3(grand.total)}</td>
                  </tr>
                )}

                <tr><td></td></tr>

                {/* ===== bottom summary : LEFT = Total Wt  |  RIGHT = Add / Less table ===== */}
                {Array.from({ length: summaryRowCount }).map((_, i) => {
                  const left = i === 0 ? null : leftRows[i - 1]; // row 0 is the "Total Wt" title
                  const right = rightRows[i];
                  return (
                    <tr key={i}>
                      {/* left side (2 columns) */}
                      {i === 0 ? (
                        <>
                          <td></td>
                          <td style={bold}>Total Wt</td>
                        </>
                      ) : left ? (
                        <>
                          <td style={left[2] ? bold : box}>{left[0]}</td>
                          <td style={left[2] ? bold : box}>{left[1]}</td>
                        </>
                      ) : (
                        <><td></td><td></td></>
                      )}

                      {/* empty gap between the two tables */}
                      <td colSpan={30}></td>

                      {/* right side (3 columns) */}
                      {right ? (
                        <>
                          <td style={bold}>{right[0]}</td>
                          <td style={bold}>{right[1]}</td>
                          <td style={bold}>{right[2]}</td>
                        </>
                      ) : null}
                    </tr>
                  );
                })}

              </tbody>
            </table>
          </div>

          
        </div>
      ) : (
        <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
      )}
    </>
  );
};

export default SaleCaratLaneExcel;