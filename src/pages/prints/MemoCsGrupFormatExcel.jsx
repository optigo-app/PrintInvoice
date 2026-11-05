// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=Sk1JLzM0OS8yMDI2&evn=TWVtbw==&pnm=bWVtbyBjcyBncm91cCBmb3JtYXQ=&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const isRound = (d) => /rnd|round/i.test(d?.ShapeName || '');
const sum = (arr, key) => (arr || []).reduce((s, x) => s + (Number(x?.[key]) || 0), 0);
const f3 = (v) => (Number(v) || 0).toFixed(3);

// diamond group: non-round (D) and round (D1)
const diaGroup = (list) => {
  if (!list.length) return { wt: '', rate: '', amt: '' };
  const wt = sum(list, 'Wt');
  const amt = sum(list, 'Amount');
  return { wt: f3(wt), rate: f3(wt === 0 ? 0 : amt / wt), amt: f3(amt) };
};

const SaleCSGroupFormat = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
  const [result, setResult] = useState(null);
  const [msg, setMsg] = useState("");
  const [loader, setLoader] = useState(true);

  useEffect(() => {
    const sendData = async () => {
      try {
        const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
        if (data?.Status === '200') {
          if (!isObjectEmpty(data?.Data)) {
            const copydata = cloneDeep(data?.Data);
            copydata.BillPrint_Json[0].address = copydata?.BillPrint_Json[0]?.Printlable?.split("\r\n");
            const datas = OrganizeDataPrint(
              copydata?.BillPrint_Json[0],
              copydata?.BillPrint_Json1,
              copydata?.BillPrint_Json2
            );
            setResult(datas);
            setLoader(false);
            // auto download excel
            setTimeout(() => {
              document.getElementById('test-table-xls-button')?.click();
            }, 800);
          } else {
            setLoader(false);
            setMsg("Data Not Found");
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

  // rows sorted by job no
  const list = [...(result?.resultArray || [])].sort((a, b) => (a?.J_JobNo || 0) - (b?.J_JobNo || 0));

  const rows = list.map((e) => {
    const dias = e?.diamonds || [];
    return {
      cat: e?.Categoryname,
      tag: e?.SrJobno,
      pcs: e?.Quantity || 0,
      gr: e?.grosswt,
      d: diaGroup(dias.filter((x) => !isRound(x))),
      d1: diaGroup(dias.filter((x) => isRound(x))),
      nt: e?.NetWt,
      fine: e?.Tunch,
      finewt: e?.PureNetWt,
      gold: e?.MetalAmount,
      stone: (e?.DiamondAmount || 0) + (e?.CsAmount || 0) + (e?.MiscAmount || 0),
      mcrate: e?.MaKingCharge_Unit,
      mcamt: e?.MakingAmount,
      total: e?.TotalAmount,
      huid: e?.HUID || '',
      remark: e?.CertRemark || '',
    };
  });

  const num = (k) => rows.reduce((s, r) => s + (Number(r?.[k]) || 0), 0);
  const dnum = (g, k) => rows.reduce((s, r) => s + (Number(r?.[g]?.[k]) || 0), 0);

  return (
    <>
      {loader ? <Loader /> : (
        msg === '' ? (
          <div style={{ paddingBottom: '5rem' }}>
            <ReactHTMLTableToExcel
              id="test-table-xls-button"
              className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
              table="table-to-xls"
              filename={`${result?.header?.InvoiceNo}`}
              sheet={`${result?.header?.InvoiceNo}`}
              buttonText="Download as XLS"
            />

            <table id="table-to-xls">
              <thead>
                <tr>
                  <th>SrNo</th>
                  <th>Itemno</th>
                  <th>LineId</th>
                  <th>Tag</th>
                  <th>Pcs</th>
                  <th>GrWt</th>
                  <th>D WT</th>
                  <th>D RATE</th>
                  <th>D AMT</th>
                  <th>D WT1</th>
                  <th>D RATE1</th>
                  <th>D AMT1</th>
                  <th>NtWt</th>
                  <th>Fine %</th>
                  <th>FineWt</th>
                  <th>GoldAmt</th>
                  <th>STONEAMT</th>
                  <th>McRate</th>
                  <th>McAmt</th>
                  <th>Total</th>
                  <th>HUIDNO</th>
                  <th>Certificate Remarks</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{r.cat}</td>
                    <td>{r.lineid}</td>
                    <td>{r.tag}</td>
                    <td>{r.pcs}</td>
                    <td>{f3(r.gr)}</td>
                    <td>{r.d.wt}</td>
                    <td>{r.d.rate}</td>
                    <td>{r.d.amt}</td>
                    <td>{r.d1.wt}</td>
                    <td>{r.d1.rate}</td>
                    <td>{r.d1.amt}</td>
                    <td>{f3(r.nt)}</td>
                    <td>{f3(r.fine)}</td>
                    <td>{f3(r.finewt)}</td>
                    <td>{f3(r.gold)}</td>
                    <td>{f3(r.stone)}</td>
                    <td>{f3(r.mcrate)}</td>
                    <td>{f3(r.mcamt)}</td>
                    <td>{f3(r.total)}</td>
                    <td>{r.huid}</td>
                    <td>{r.remark}</td>
                  </tr>
                ))}

                {/* TOTAL ROW */}
                <tr>
                  <td></td>
                  <td>Total</td>
                  <td></td>
                  <td></td>
                  <td>{num('pcs')}</td>
                  <td>{f3(num('gr'))}</td>
                  <td>{f3(dnum('d', 'wt'))}</td>
                  <td></td>
                  <td>{f3(dnum('d', 'amt'))}</td>
                  <td>{f3(dnum('d1', 'wt'))}</td>
                  <td></td>
                  <td>{f3(dnum('d1', 'amt'))}</td>
                  <td>{f3(num('nt'))}</td>
                  <td></td>
                  <td>{f3(num('finewt'))}</td>
                  <td>{f3(num('gold'))}</td>
                  <td>{f3(num('stone'))}</td>
                  <td>{f3(num('mcrate'))}</td>
                  <td>{f3(num('mcamt'))}</td>
                  <td>{f3(num('total'))}</td>
                  <td></td>
                  <td></td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
        )
      )}
    </>
  );
};

export default SaleCSGroupFormat;