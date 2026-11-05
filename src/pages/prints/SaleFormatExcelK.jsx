// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBHcm91cCBr&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

/* ---------------- small helpers ---------------- */
const num = (v) => Number(v) || 0;
const f2 = (v) => num(v).toFixed(2);
const f3 = (v) => num(v).toFixed(3);
const sum = (list, fn) => (list || []).reduce((s, x) => s + num(fn(x)), 0);

const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
  const d = new Date();
  return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// <Blank count={3} /> => <td></td><td></td><td></td>
const Blank = ({ count }) => Array.from({ length: count }).map((_, i) => <td key={i}></td>);

// job level values (all jobs of a group job are added)
const chainOf = (job) =>
  sum(job.all, (j) => sum((j.finding || []).filter((f) => /chain/i.test(f.FindingTypename)), (f) => f.Wt));
const netOf = (job) => sum(job.all, (j) => j.NetWt) - chainOf(job);
const grossOf = (job) => sum(job.all, (j) => j.grosswt);
const metalValueOf = (job) =>
  sum(job.all, (j) => num(j.totals?.metal?.IsPrimaryMetal_Amount) + num(j.totals?.finding?.Amount));
const childMakingOf = (job) => sum(job.all.slice(1), (j) => j.MakingAmount);

// same shape + quality + colour => one row. order : colour, quality, shape
const mergeStones = (list) => {
  const out = [];
  list.forEach((s) => {
    const found = out.find(
      (x) => x.ShapeName === s.ShapeName && x.QualityName === s.QualityName && x.Colorname === s.Colorname
    );
    if (found) {
      found.Pcs += num(s.Pcs);
      found.Wt += num(s.Wt);
      found.Amount += num(s.Amount);
    } else {
      out.push({ ...s, Pcs: num(s.Pcs), Wt: num(s.Wt), Amount: num(s.Amount) });
    }
  });
  return out.sort(
    (a, b) =>
      (a.Colorname || '').localeCompare(b.Colorname || '') ||
      (a.QualityName || '').localeCompare(b.QualityName || '') ||
      (a.ShapeName || '').localeCompare(b.ShapeName || '')
  );
};

// per piece weight range  ->  0.031-0.040
const caratRange = (wt, pcs) => {
  if (!num(pcs)) return '';
  const p = Math.round((num(wt) / num(pcs)) * 10000) / 10000;
  const up = Math.ceil(+(p * 100).toFixed(6));
  return `${((up - 1) / 100 + 0.001).toFixed(3)}-${(up / 100).toFixed(3)}`;
};

/* ---------------- component ---------------- */
const SaleFormatExcelK = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
  const [result, setResult] = useState(null);
  const [jobs, setJobs] = useState([]);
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

    // sort by job no and join group jobs (child job goes under main job)
    const sorted = [...(datas?.resultArray ?? [])].sort((a, b) => num(a.J_JobNo) - num(b.J_JobNo));
    const groups = [];
    sorted.forEach((job) => {
      const isChild = job.GroupJob && job.GroupJob !== job.SrJobno;
      const group = isChild && groups.find((g) => g.main.SrJobno === job.GroupJob);
      if (group) group.all.push(job);
      else groups.push({ main: job, all: [job] });
    });

    const jobList = groups.map((g) => ({
      main: g.main,
      all: g.all,
      diamonds: mergeStones(g.all.flatMap((j) => j.diamonds || [])),
      colorStones: mergeStones(
        g.all.flatMap((j) => (j.colorstone || []).filter((c) => c.MasterManagement_DiamondStoneTypeid === 2))
      ),
      misc: mergeStones(g.all.flatMap((j) => (j.misc || []).filter((m) => m.IsHSCOE === 0))),
    }));

    setResult(datas);
    setJobs(jobList);
  };

  // download both tables as 2 sheets of one excel file
  const exportExcel = () => {
    const sheets = [
      ['OrnamentHierarchyDetails', 'table-sheet-1'],
      ['StoneDetails', 'table-sheet-2'],
    ];
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    let xml = '<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n';
    xml += '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">';
    xml += '<Styles><Style ss:ID="BoldColumn"><Font ss:Bold="1"/></Style>';
    xml += '<Style ss:ID="s62"><NumberFormat ss:Format="@"/></Style>';
    xml += '<Style ss:ID="s63"><NumberFormat ss:Format="@"/><Alignment ss:Horizontal="Right" ss:Vertical="Top"/></Style></Styles>';

    sheets.forEach(([name, id]) => {
      xml += `<Worksheet ss:Name="${name}"><Table>`;
      document.querySelectorAll(`#${id} tr`).forEach((tr) => {
        xml += '<Row>';
        tr.querySelectorAll('th,td').forEach((td) => {
          const text = td.textContent.trim();
          const isNum = td.getAttribute('data-t') === 'n' && text !== '';
          const style = td.tagName === 'TH' ? 'BoldColumn' : isNum ? 's63' : 's62';
          xml += `<Cell ss:StyleID="${style}"><Data ss:Type="${isNum ? 'Number' : 'String'}">${esc(text)}</Data></Cell>`;
        });
        xml += '</Row>';
      });
      xml += '</Table></Worksheet>';
    });
    xml += '</Workbook>';

    const invNo = `${result?.header?.InvoiceNo ?? invoiceNo ?? ''}`.toLowerCase();
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${invNo}_${getStamp()}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // auto download once the tables are drawn
  useEffect(() => {
    if (!loader && msg === '' && jobs.length > 0) {
      const timer = setTimeout(() => {
        const button = document.getElementById('export-excel-button');
        if (button) button.click();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [loader, msg, jobs]);

  return (
    <>
      {loader ? (
        <Loader />
      ) : msg === '' ? (
        <div style={{ paddingBottom: '5rem' }}>
          <button
            id="export-excel-button"
            className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5 mb-3"
            onClick={exportExcel}
          >
            Download as XLS
          </button>

          {/* ===================== SHEET 1 : OrnamentHierarchyDetails ===================== */}
          <div style={{ overflow: 'auto' }}>
            <table id="table-sheet-1">
              <thead>
                <tr>
                  <th>SlNo</th><th>Location</th><th>Design No</th><th>Batch No</th><th>Certification Agency</th>
                  <th>Certificate No.</th><th>Group</th><th>Purity</th><th>Make Category</th><th>Make</th>
                  <th>Section</th><th>Subsection</th><th>Range</th><th>Brand</th><th>Design</th>
                  <th>Length</th><th>Size</th><th>Metal Color</th><th>Screw Type</th><th>Pieces</th>
                  <th>Gr Weight</th><th>D Carat</th><th>C. St. Carat</th><th>Ceramic Cts.</th><th>Net Weight</th>
                  <th>BackChain Weight</th><th>Certificate Ornament Weight</th><th>Metal Rate</th><th>Metal Value</th><th>MC Unit</th>
                  <th>MC Pure Purity %</th><th>MC Rate</th><th>MC Value</th><th>Finding MC Rate</th><th>Finding MC Value</th>
                  <th>Certification Charges</th><th>Hallmarking Charges</th><th>Stamping Charges</th><th>Certification Charge</th><th>HallMark Charges</th>
                  <th>Magnet Charges</th><th>Vermal charges</th><th>Dancing Collet</th><th>Other6</th><th>MinaCharges</th>
                  <th>Fittingcharges</th><th>Other9</th><th>Amaking</th><th>STAMPING Charge1</th><th>casting</th>
                  <th>sandblast</th><th>Other14</th><th>Hand Shouldering</th><th>Assembling1</th><th>Milgrain</th>
                  <th>Soldering1</th><th>Engrave</th><th>Wax</th><th>Purchase Rate</th><th>MRP</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job, index) => (
                  <tr key={index}>
                    <td>{index + 1}</td>
                    <td></td>
                    <td>{job.main.designno}</td>
                    <td>{job.main.SrJobno}</td>
                    <Blank count={2} />
                    <td>{job.diamonds.length > 0 ? 'DIAMOND GOLD ORNAMENTS' : 'GOLD ORNAMENTS'}</td>
                    <td>{f3(num(job.main.MetalPriceRatio) * 10)}</td>
                    <td></td>
                    <td>Local</td>
                    <td>{job.main.Categoryname}</td>
                    <td>FANCY</td>
                    <td>{job.diamonds.length > 0 ? '0.001 - 100.00 CT' : ''}</td>
                    <Blank count={3} />
                    <td>{job.main.Size}</td>
                    <td>{job.main.MetalColor}</td>
                    <td></td>
                    <td>{job.main.Quantity}</td>
                    <td>{f3(grossOf(job))}</td>
                    <td>{job.diamonds.length > 0 ? f3(sum(job.diamonds, (d) => d.Wt)) : ''}</td>
                    <td>{job.colorStones.length > 0 ? f3(sum(job.colorStones, (d) => d.Wt)) : ''}</td>
                    <td></td>
                    <td>{f3(netOf(job))}</td>
                    <td>{chainOf(job) ? f3(chainOf(job)) : ''}</td>
                    <td>{f3(grossOf(job))}</td>
                    <td>{f2(job.main.primary_metal_rate)}</td>
                    <td>{f2(metalValueOf(job))}</td>
                    <td>Per Gram</td>
                    <td></td>
                    <td>{num(job.main.MaKingCharge_Unit) ? f2(job.main.MaKingCharge_Unit) : ''}</td>
                    <td>{num(job.main.MakingAmount) ? f2(job.main.MakingAmount) : ''}</td>
                    <td>{job.all.length > 1 && num(job.all[1].MaKingCharge_Unit) ? f2(job.all[1].MaKingCharge_Unit) : ''}</td>
                    <td>{childMakingOf(job) ? f2(childMakingOf(job)) : ''}</td>
                    <Blank count={25} />
                  </tr>
                ))}

                {/* total row */}
                <tr>
                  <Blank count={19} />
                  <td>{sum(jobs, (j) => j.main.Quantity)}</td>
                  <td>{f3(sum(jobs, (j) => grossOf(j)))}</td>
                  <td>{f3(sum(jobs, (j) => sum(j.diamonds, (d) => d.Wt)))}</td>
                  <td>{f3(sum(jobs, (j) => sum(j.colorStones, (d) => d.Wt)))}</td>
                  <td></td>
                  <td>{f3(sum(jobs, (j) => netOf(j)))}</td>
                  <td>{f3(sum(jobs, (j) => chainOf(j)))}</td>
                  <td>{f3(sum(jobs, (j) => grossOf(j)))}</td>
                  <td></td>
                  <td>{f2(sum(jobs, (j) => metalValueOf(j)))}</td>
                  <Blank count={3} />
                  <td>{f2(sum(jobs, (j) => j.main.MakingAmount))}</td>
                  <td></td>
                  <td>{f2(sum(jobs, (j) => childMakingOf(j)))}</td>
                  <Blank count={25} />
                </tr>
              </tbody>
            </table>
          </div>

          <br />

          {/* ===================== SHEET 2 : StoneDetails ===================== */}
          <div style={{ overflow: 'auto' }}>
            <table id="table-sheet-2">
              <thead>
                <tr>
                  <th>Sl. No.</th><th>Row No</th><th>Design No.</th><th>Batch No.</th><th>Stone Type</th>
                  <th>Colour</th><th>Clarity</th><th>Cut</th><th>Shape</th><th>Quality</th>
                  <th>Pieces</th><th>Carat Range</th><th>D. Carat</th><th>C. St. Carat</th><th>D. Rate/Carat</th>
                  <th>C. St. Rate/Carat</th><th>D. Amount</th><th>C. St. Amount</th><th>Ceramic Cts.</th><th>Ceramic Per Cts.</th>
                  <th>Ceramic Value</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job, index) => (
                  <React.Fragment key={index}>

                    {/* diamonds */}
                    {job.diamonds.map((s, i) => (
                      <tr key={`d${i}`}>
                        <td data-t="n">{index + 1}</td>
                        <td></td>
                        <td>{job.main.designno}</td>
                        <td>{job.main.SrJobno}</td>
                        <td>DIAMOND</td>
                        <td>{s.Colorname}</td>
                        <td>{s.QualityName}</td>
                        <td>IDEAL CUT</td>
                        <td>{s.ShapeName}</td>
                        <td></td>
                        <td data-t="n">{s.Pcs}</td>
                        <td>{caratRange(s.Wt, s.Pcs)}</td>
                        <td>{f3(s.Wt)}</td>
                        <td></td>
                        <td>{f2(s.Wt ? s.Amount / s.Wt : 0)}</td>
                        <td></td>
                        <td>{f3(s.Amount)}</td>
                        <Blank count={4} />
                      </tr>
                    ))}

                    {/* colour stones */}
                    {job.colorStones.map((s, i) => (
                      <tr key={`c${i}`}>
                        <td data-t="n">{index + 1}</td>
                        <td></td>
                        <td>{job.main.designno}</td>
                        <td>{job.main.SrJobno}</td>
                        <td>COLOR STONE</td>
                        <td>{s.Colorname}</td>
                        <td>{s.QualityName}</td>
                        <td>IDEAL CUT</td>
                        <td>{s.ShapeName}</td>
                        <td></td>
                        <td data-t="n">{s.Pcs}</td>
                        <td>{caratRange(s.Wt, s.Pcs)}</td>
                        <td></td>
                        <td>{f3(s.Wt)}</td>
                        <td></td>
                        <td>{f2(s.Wt ? s.Amount / s.Wt : 0)}</td>
                        <td></td>
                        <td>{num(s.Amount) ? f3(s.Amount) : ''}</td>
                        <Blank count={3} />
                      </tr>
                    ))}

                    {/* misc */}
                    {job.misc.map((s, i) => (
                      <tr key={`m${i}`}>
                        <td data-t="n">{index + 1}</td>
                        <td></td>
                        <td>{job.main.designno}</td>
                        <td>{job.main.SrJobno}</td>
                        <td>{s.ShapeName}</td>
                        <Blank count={5} />
                        <td data-t="n">{s.Pcs}</td>
                        <td>{caratRange(s.Wt, s.Pcs)}</td>
                        <td></td>
                        <td>{f3(s.Wt)}</td>
                        <td></td>
                        <td>{f2(s.Wt ? s.Amount / s.Wt : 0)}</td>
                        <td></td>
                        <td>{num(s.Amount) ? f3(s.Amount) : ''}</td>
                        <Blank count={3} />
                      </tr>
                    ))}

                  </React.Fragment>
                ))}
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

export default SaleFormatExcelK;
