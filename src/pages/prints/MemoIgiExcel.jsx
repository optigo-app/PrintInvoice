// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=Sk1JLzM0OS8yMDI2&evn=TWVtbw==&pnm=bWVtbyBpZ2k=&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=


import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

// metal color -> Y / W / R
const getMetalColor = (c) => {
  const v = (c || '').toString().trim().toUpperCase();
  if (!v) return '';
  if (v.startsWith('Y')) return 'Y';
  if (v.startsWith('W')) return 'W';
  if (v.startsWith('R') || v.startsWith('P')) return 'R';
  return v.charAt(0);
};

const MemoIgiExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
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
              filename={`Memo_IGI_${result?.header?.InvoiceNo}`}
              sheet={`Memo_IGI_${result?.header?.InvoiceNo}`}
              buttonText="Download as XLS"
            />

            <table id="table-to-xls">
              <thead>
                <tr>
                  <th>IGI Number</th>
                  <th>Style Number</th>
                  <th>Gross Weight</th>
                  <th>Diamond Weight</th>
                  <th>No Of Diamonds</th>
                  <th>Jewelry Description</th>
                  <th>Metal Color</th>
                  <th>Metal Type</th>
                  <th>Shape</th>
                  <th>Color Criteria</th>
                  <th>Clarity Criteria</th>
                  <th>Finish Criteria</th>
                  <th>Hallmark</th>
                  <th>Center Stone Shape</th>
                  <th>Center Diamond Weight</th>
                  <th>Center No Of Diamonds</th>
                  <th>Center Color Criteria</th>
                  <th>Center Clarity Criteria</th>
                  <th>Center Finish Criteria</th>
                  <th>Prefix</th>
                  <th>Suffix</th>
                  <th>Colored Stone</th>
                  <th>Enameling</th>
                  <th>Report Comments</th>
                  <th>Color Stone Shape</th>
                  <th>Color Stone Clarity</th>
                  <th>Color Stone Color</th>
                  <th>Color Stone Weight</th>
                </tr>
              </thead>

              <tbody>
                {result?.resultArray?.map((e, i) => (
                  <tr key={i}>
                    <td></td>
                    <td>{e?.designno}</td>
                    <td>{(e?.grosswt || 0).toFixed(2)}</td>
                    <td>{(e?.totals?.diamonds?.Wt || 0).toFixed(2)}</td>
                    <td>{e?.totals?.diamonds?.Pcs || 0}</td>
                    <td>{e?.Categoryname}</td>
                    <td>{getMetalColor(e?.MetalColor)}</td>
                    <td>{e?.MetalType}</td>
                    <td>{e?.diamonds?.[0]?.ShapeName || ''}</td>
                    <td>{e?.diamonds?.[0]?.Colorname || ''}</td>
                    <td>{e?.diamonds?.[0]?.QualityName || ''}</td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td>{e?.SrJobno}</td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td></td>
                    <td>{e?.colorstone?.[0]?.ShapeName || ''}</td>
                    <td>{e?.colorstone?.[0]?.QualityName || ''}</td>
                    <td>{e?.colorstone?.[0]?.Colorname || ''}</td>
                    <td>{(e?.totals?.colorstone?.Wt || 0).toFixed(2)}</td>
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

export default MemoIgiExcel;
