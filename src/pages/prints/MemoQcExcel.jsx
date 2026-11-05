import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const MemoQcExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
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

  return (
    <>
      {loader ? <Loader /> : (
        msg === '' ? (
          <div style={{ paddingBottom: '5rem' }}>
            <ReactHTMLTableToExcel
              id="test-table-xls-button"
              className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
              table="table-to-xls"
              filename={`Memo_QC_${result?.header?.InvoiceNo}`}
              sheet={`Memo_QC_${result?.header?.InvoiceNo}`}
              buttonText="Download as XLS"
            />

            <table id="table-to-xls">
              <thead>
                <tr>
                  <th>sr_no</th>
                  <th>barcode_no</th>
                  <th>cl_sku_no</th>
                  <th>cl_Po_no</th>
                  <th>style_no</th>
                  <th>barcode_status</th>
                  <th>order_type</th>
                  <th>QC Check Person</th>
                </tr>
              </thead>

              <tbody>
                {[...(result?.resultArray || [])]
                  .sort((a, b) => (a?.J_JobNo || 0) - (b?.J_JobNo || 0))
                  .map((e, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td></td>
                      <td></td>
                      <td>{e?.PO || ''}</td>
                      <td>{e?.designno}</td>
                      <td></td>
                      <td>{e?.OrderType || e?.order_type || ''}</td>
                      <td></td>
                    </tr>
                  ))}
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

export default MemoQcExcel;
