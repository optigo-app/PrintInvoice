// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=Sk1JLzM0OS8yMDI2&evn=TWVtbw==&pnm=bWVtbyBzamw=&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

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

const numFmt = { msoNumberFormat: '"#,##0.000"' };
const numFmtBold = { fontWeight: 'bold', msoNumberFormat: '"#,##0.000"' };
const headStyle = { textAlign: 'center', verticalAlign: 'middle', fontWeight: 'bold' };

const MemoSjlExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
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
              filename={`MemoSGL_${result?.header?.InvoiceNo}`}
              sheet={`MemoSGL_${result?.header?.InvoiceNo}`}
              buttonText="Download as XLS"
            />

            <table id="table-to-xls">
              <tbody>
                <tr>
                  <td style={headStyle}>Sr. No</td>
                  <td style={headStyle}>Jewelry Description</td>
                  <td style={headStyle}>Design no</td>
                  <td style={headStyle}>Job no</td>
                  <td style={headStyle}>Metal Type/Color</td>
                  <td style={headStyle}>Gross wt</td>
                  <td style={headStyle}>Diamond Weight</td>
                  <td style={headStyle}>No.of Diamond</td>
                  <td style={headStyle}>Shape</td>
                  <td style={headStyle}>Clarity Criteria</td>
                  <td style={headStyle}>Colour Criteria</td>
                  <td style={headStyle}>Gem Stones</td>
                </tr>

                {[...(result?.resultArray || [])]
                  .sort((a, b) => {
                    const da = (a?.designno || '').toString().toLowerCase();
                    const db = (b?.designno || '').toString().toLowerCase();
                    return da < db ? -1 : da > db ? 1 : 0;
                  })
                  .map((e, i) => {
                    const dia = e?.diamonds?.[0];
                    const hasDia = (e?.diamonds?.length || 0) > 0;
                    return (
                      <React.Fragment key={i}>
                        <tr>
                          <td>{i + 1}</td>
                          <td align="left">{e?.Categoryname}</td>
                          <td align="left">{e?.designno}</td>
                          <td align="left">{`${e?.SrJobno}\u00A0`}</td>
                          <td align="left">{`${e?.MetalTypePurity} ${getMetalColor(e?.MetalColor)}`}</td>
                          <td style={numFmt}>{e?.grosswt}</td>
                          <td style={numFmt}>{hasDia ? (e?.totals?.diamonds?.Wt || 0).toFixed(3) : ''}</td>
                          <td>{hasDia ? (e?.totals?.diamonds?.Pcs || 0) : ''}</td>
                          <td align="left">{dia?.ShapeName || ''}</td>
                          <td align="left">{dia?.QualityName || ''}</td>
                          <td align="left">{dia?.Colorname || ''}</td>
                          <td align="left">
                            {(e?.colorstone || [])
                              .map((c) => `${c?.ShapeName} ${c?.Pcs} PCS/${(c?.Wt || 0).toFixed(3)}`)
                              .join(', ')}
                          </td>
                        </tr>

                        {/* sub total row (only when job has diamonds) */}
                        {hasDia && (
                          <tr>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td style={numFmtBold}>{(e?.totals?.diamonds?.Wt || 0).toFixed(3)}</td>
                            <td style={{ fontWeight: 'bold' }}>{e?.totals?.diamonds?.Pcs || 0}</td>
                            <td></td>
                            <td></td>
                            <td></td>
                            <td></td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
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

export default MemoSjlExcel;
