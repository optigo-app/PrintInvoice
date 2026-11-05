import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const MemoDhcExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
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

  // rows sorted by design no (case-insensitive)
  const list = [...(result?.resultArray || [])].sort((a, b) => {
    const da = (a?.designno || '').toString().toLowerCase();
    const db = (b?.designno || '').toString().toLowerCase();
    return da < db ? -1 : da > db ? 1 : 0;
  });

  const totalGross = list.reduce((s, e) => s + (Number(e?.grosswt) || 0), 0);
  const totalPcs = list.reduce((s, e) => s + (Number(e?.totals?.diamonds?.Pcs) || 0), 0);
  const totalWt = list.reduce((s, e) => s + (Number(e?.totals?.diamonds?.Wt) || 0), 0);

  return (
    <>
      {loader ? <Loader /> : (
        msg === '' ? (
          <div style={{ paddingBottom: '5rem' }}>
            <ReactHTMLTableToExcel
              id="test-table-xls-button"
              className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
              table="table-to-xls"
              filename={`Memo_DHC_${result?.header?.InvoiceNo}`}
              sheet={`Memo_DHC_${result?.header?.InvoiceNo}`}
              buttonText="Download as XLS"
            />

            <table id="table-to-xls">
              <thead>
                <tr>
                  <th>SL#</th>
                  <th>UNIQUE ID</th>
                  <th>ITEM</th>
                  <th>DESIGN</th>
                  <th>GSWT(gm)</th>
                  <th>DMD PCS</th>
                  <th>DMD (ct)</th>
                </tr>
              </thead>

              <tbody>
                {list.map((e, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td></td>
                    <td>{e?.Categoryname}</td>
                    <td>{e?.designno}</td>
                    <td>{(e?.grosswt || 0).toFixed(2)}</td>
                    <td>{e?.totals?.diamonds?.Pcs || 0}</td>
                    <td>{(e?.totals?.diamonds?.Wt || 0).toFixed(2)}</td>
                  </tr>
                ))}

                {/* TOTAL ROW */}
                <tr>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td>{totalGross.toFixed(2)}</td>
                  <td>{totalPcs}</td>
                  <td>{totalWt.toFixed(2)}</td>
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

export default MemoDhcExcel;