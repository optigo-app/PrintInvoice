// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBmb3JtYXQgbQ==&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=
import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
const num = (v) => Number(v) || 0;
const f3 = (v) => num(v).toFixed(3); // 3 decimals -> weights, op value
const f2 = (v) => num(v).toFixed(2); // 2 decimals -> rates, charges

// DDMMYYYYHHMMSS (used in file name)
const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
  const d = new Date();
  return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// draws "count" empty cells  ->  <Blank count={3} /> = <td></td><td></td><td></td>
const Blank = ({ count }) =>
  Array.from({ length: count }).map((_, i) => <td key={i}></td>);

// same shape + quality + colour + size => ONE row (pcs and weight are added)
const mergeStones = (list) => {
  const out = [];
  list.forEach((s) => {
    const found = out.find(
      (x) =>
        x.ShapeName === s.ShapeName &&
        x.QualityName === s.QualityName &&
        x.Colorname === s.Colorname &&
        x.SizeName === s.SizeName &&
        x.CustomSize === s.CustomSize
    );
    if (found) {
      found.Pcs += num(s.Pcs);
      found.Wt += num(s.Wt);
    } else {
      out.push({ ...s, Pcs: num(s.Pcs), Wt: num(s.Wt) });
    }
  });
  // print order : by size, then by shape
  return out.sort((a, b) => a.SizeName.localeCompare(b.SizeName) || a.ShapeName.localeCompare(b.ShapeName));
};

/* ------------------------------------------------------------------ */
/* component                                                           */
/* ------------------------------------------------------------------ */
const SaleFormatExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
  const [result, setResult] = useState(null); // organised data (header)
  const [jobs, setJobs] = useState([]);       // one item per job (main job + its stones)
  const [total, setTotal] = useState(null);   // last total row
  const [msg, setMsg] = useState('');
  const [loader, setLoader] = useState(true);

  // ---- call api ----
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

  // ---- prepare data for the table ----
  const loadData = (data) => {
    const copydata = cloneDeep(data);
    copydata.BillPrint_Json[0].address = copydata?.BillPrint_Json[0]?.Printlable?.split('\r\n');

    const datas = OrganizeDataPrint(
      copydata?.BillPrint_Json[0],
      copydata?.BillPrint_Json1,
      copydata?.BillPrint_Json2
    );

    // 1) sort by job number and join group jobs (child job goes under its main job)
    const sorted = [...(datas?.resultArray ?? [])].sort((a, b) => num(a.J_JobNo) - num(b.J_JobNo));
    const groups = [];
    sorted.forEach((job) => {
      const isChild = job.GroupJob && job.GroupJob !== job.SrJobno;
      const group = isChild && groups.find((g) => g.main.SrJobno === job.GroupJob);
      if (group) group.children.push(job);
      else groups.push({ main: job, children: [] });
    });

    // 2) one object per job
    const totalRow = { pcs: 0, gross: 0, opValue: 0, wastage: 0, handling: 0 };

    const jobList = groups.map((group) => {
      const main = group.main;
      const all = [main, ...group.children]; // all jobs printed together

      const diamonds = mergeStones(all.flatMap((j) => j.diamonds || []));
      const colorStones = mergeStones(
        all.flatMap((j) => (j.colorstone || []).filter((c) => c.MasterManagement_DiamondStoneTypeid === 2))
      );
      const misc = mergeStones(all.flatMap((j) => (j.misc || []).filter((m) => m.IsHSCOE === 0)));
      const stones = [...diamonds, ...colorStones, ...misc];

      const grossWt = all.reduce((s, j) => s + num(j.grosswt), 0);
      const netWt = all.reduce((s, j) => s + num(j.NetWt), 0);

      // totals of the last row (labour / wastage / handling are taken from main job)
      totalRow.pcs += stones.reduce((s, x) => s + x.Pcs, 0);
      totalRow.gross += grossWt;
      totalRow.opValue += num(main.MakingAmount);
      totalRow.wastage += num(main.Wastage);
      totalRow.handling += num(main.TotalDiamondHandling);

      return { main, grossWt, netWt, stones };
    });

    setResult(datas);
    setJobs(jobList);
    setTotal(totalRow);
  };

  // ---- download automatically once the table is drawn ----
  useEffect(() => {
    if (!loader && msg === '' && jobs.length > 0) {
      const timer = setTimeout(() => {
        const button = document.getElementById('test-table-xls-button');
        if (button) button.click();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [loader, msg, jobs]);

  const invNo = `${result?.header?.InvoiceNo ?? invoiceNo ?? ''}`.toLowerCase();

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
            filename={`Sale_Format_${invNo}_${getStamp()}`}
            sheet={`Sale_Format_${invNo}`}
            buttonText="Download as XLS"
          />
          <div style={{ overflow: 'auto' }}>
            <table id="table-to-xls">

              {/* ================= HEADINGS (37 columns) ================= */}
              <thead>
                <tr>
                  <th>Line Number</th>
                  <th>Vendor Design No.</th>
                  <th>Vendor Job No.</th>
                  <th>Job card No</th>
                  <th>Is Calculate</th>
                  <th>Design code</th>
                  <th>Purity</th>
                  <th>Size</th>
                  <th>Colour</th>
                  <th>Polish</th>
                  <th>SKU number</th>
                  <th>Batch</th>
                  <th>CW quantity</th>
                  <th>Quantity</th>
                  <th>Setting type code</th>
                  <th>Setting Charge</th>
                  <th>Calculate Setting</th>
                  <th>Fitting type code</th>
                  <th>Fitting charge</th>
                  <th>Calculate Fitting</th>
                  <th>Op. rate</th>
                  <th>Rate type</th>
                  <th>Op Value</th>
                  <th>Wastage qty</th>
                  <th>Wastage type</th>
                  <th>Wastage value</th>
                  <th>Handing charge</th>
                  <th>Credit Vend</th>
                  <th>HmDone</th>
                  <th>Metal Conversion</th>
                  <th>Cert. number</th>
                  <th>HUID</th>
                  <th>FMK/GIA number</th>
                  <th>Flouroscence code</th>
                  <th>Soli.Cut</th>
                  <th>Symm/PolishCode</th>
                  <th>Product ID</th>
                </tr>
              </thead>

              <tbody>
                {jobs.map((job, index) => (
                  <React.Fragment key={index}>

                    {/* ---------- 1) JOB ROW ---------- */}
                    <tr>
                      <td>{index + 1}</td>                          
                      <td>{job.main.designno}</td>                  
                      <td>{"'"+job.main.SrJobno}</td>               
                      <td>{job.main.lineid}</td>                    
                      <td>1</td>                                    
                      <Blank count={5} />                           
                      <td>{job.main.JobSKUNo}</td>                  
                      <Blank count={2} />                           
                      <td>{f3(job.grossWt)}</td>                    
                      <Blank count={6} />                           
                      <td>{f2(job.main.MaKingCharge_Unit)}</td>     
                      <td>weight</td>                               
                      <td>{f3(job.main.MakingAmount)}</td>          
                      <Blank count={2} />                           
                      <td>{f3(job.main.Wastage)}</td>               
                      <td>{f2(job.main.TotalDiamondHandling)}</td>  
                      <td></td>                                     
                      <td>{job.main.isWithHallMark}</td>            
                      <Blank count={2} />                           
                      <td>{job.main.HUID}</td>                      
                      <Blank count={5} />                           
                    </tr>

                    {/* ---------- 2) METAL ROW ---------- */}
                    <tr>
                      <Blank count={2} />
                      <td>{job.main.SrJobno}</td>                   
                      <Blank count={2} />
                      <td>RG (Main)</td>                            
                      <td>{job.main.MetalPurity}</td>               
                      <Blank count={6} />                           
                      <td>{f3(job.netWt)}</td>                      
                      <Blank count={23} />
                    </tr>

                    {/* ---------- 3) STONE ROWS (DIAMOND / COLOR STONE / MISC) ---------- */}
                    {job.stones.map((stone, i) => (
                      <tr key={i}>
                        <Blank count={2} />
                        <td>{job.main.SrJobno}</td>                 
                        <Blank count={2} />
                        <td>{stone.MasterManagement_DiamondStoneTypeName}</td> 
                        <td></td>                                    
                        <td>{stone.SizeName}</td>                    
                        <td>{`${stone.ShapeName}/${stone.QualityName}/${stone.Colorname}`}</td> 
                        <Blank count={3} />                        
                        <td>{stone.Pcs}</td>                       
                        <td>{f3(stone.Wt)}</td>                    
                        <Blank count={23} />
                      </tr>
                    ))}

                  </React.Fragment>
                ))}

                {/* ---------- 4) TOTAL ROW ---------- */}
                {total && (
                  <tr>
                    <Blank count={12} />
                    <td>{total.pcs}</td>                            
                    <td>{f3(total.gross)}</td>                      
                    <Blank count={8} />                            
                    <td>{f3(total.opValue)}</td>                    
                    <Blank count={2} />
                    <td>{f3(total.wastage)}</td>                    
                    <td>{f2(total.handling)}</td>                   
                    <Blank count={10} />
                  </tr>
                )}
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

export default SaleFormatExcel;