// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBleHBvcnQgMQ==&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=


import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty, numberToWord } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const num = (v) => Number(v) || 0;
const f3 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(3));
const f2 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(2));

const NBSP = '\u00A0';

// Sale_Format_1_Excel_js347_29102026145112  =>  DDMMYYYYHHMMSS
const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
    const d = new Date();
    return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// table styles
const headCell = {
    verticalAlign: 'middle',
    fontWeight: 'bold',
    height: '60px',
    width: '100px',
    border: '1px solid gray',
    wordWrap: 'break-word',
    textAlign: 'center',
};
const mid = { verticalAlign: 'middle' };
const center = { verticalAlign: 'middle', textAlign: 'center' };

const SaleFormat1Excel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [msg, setMsg] = useState('');
    const [loader, setLoader] = useState(true);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === '200') {
                    const isEmpty = isObjectEmpty(data?.Data);
                    if (!isEmpty) {
                        loadData(data?.Data);
                        setLoader(false);
                    } else {
                        setLoader(false);
                        setMsg('Data Not Found');
                    }
                } else {
                    setLoader(false);
                    const err = checkMsg(data?.Message);
                    console.log(data?.Message);
                    setMsg(err);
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

        const address = copydata?.BillPrint_Json[0]?.Printlable?.split('\r\n');
        copydata.BillPrint_Json[0].address = address;

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );

        setResult(datas);
    };

    // auto download once the table is rendered
    useEffect(() => {
        if (!loader && msg === '' && result) {
            const t = setTimeout(() => {
                const button = document.getElementById('test-table-xls-button');
                if (button) button.click();
            }, 500);
            return () => clearTimeout(t);
        }
    }, [loader, msg, result]);

    const header = result?.header;
    const jobs = result?.resultArray ?? [];
    const invNo = `${header?.InvoiceNo ?? invoiceNo ?? ''}`.toLowerCase();

    // sum of one value over all jobs
    const sum = (fn) => jobs.reduce((s, e) => s + num(fn(e)), 0);

    return (
        <>
            {loader ? (
                <Loader />
            ) : msg === '' ? (
                <div style={{ paddingBottom: '5rem' }}>
                    <ReactHTMLTableToExcel
                        id="test-table-xls-button"
                        className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                        table="table-to-xls"
                        filename={`Sale_Format_1_Excel_${invNo}_${getStamp()}`}
                        sheet={`Sale_Format_1_Excel_${invNo}`}
                        buttonText="Download as XLS"
                    />

                    <table id="table-to-xls" cellSpacing="0" cellPadding="0" style={{ fontFamily: 'Calibri' }}>
                        <tbody>
                            <tr>
                                <td></td>
                            </tr>

                            {/* ================= company details | logo ================= */}
                            <tr>
                                <td colSpan={10}>
                                    <div>{header?.CompanyFullName}</div>
                                    <div>{header?.CompanyAddress}</div>
                                    <div>{header?.CompanyAddress2}</div>
                                    <div>{header?.CompanyCity}-{header?.CompanyPinCode} {header?.CompanyState} , {header?.CompanyCountry}</div>
                                    <div>{NBSP}{header?.CompanyTellNo}</div>
                                    <div>{header?.CompanyEmail} | {header?.CompanyWebsite}</div>
                                    <div>{header?.Company_VAT_GST_No} | {header?.Company_CST_STATE}-{header?.Company_CST_STATE_No} | PAN-{header?.Com_pannumber}</div>
                                </td>
                                <td colSpan={3} style={{ textAlign: 'right' }}>
                                    <img
                                        src={header?.PrintLogo}
                                        width="250"
                                        height="100"
                                        align="right"
                                        style={{ textAlign: 'center' }}
                                        alt=""
                                    />
                                    <div></div>
                                    <div></div>
                                    <div></div>
                                    <div></div>
                                    <div></div>
                                </td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            {/* ================= customer details | invoice details ================= */}
                            <tr>
                                <td colSpan={7}>
                                    <div>{header?.customerfirmname}</div>
                                    <div>{header?.CustName}</div>
                                    <div>{header?.customerstreet}</div>
                                    <div>{header?.customercity} - {header?.customerstate}</div>
                                    <div>{header?.customercountry} - {header?.PinCode}</div>
                                    <div>Mobile No : {header?.customermobileno}</div>
                                </td>
                                <td colSpan={2}></td>
                                <td>
                                    <div>Invoice No</div>
                                    <div>Invoice Date</div>
                                    <div>Currency</div>
                                </td>
                                <td colSpan={3}>
                                    <div>{header?.InvoiceNo}</div>
                                    <div>{header?.EntryDate}{NBSP}</div>
                                    <div>{header?.CurrencyCode}</div>
                                </td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={13}>
                                    Recipients #1 : {header?.SalesRepName} {NBSP}{NBSP}{NBSP}{NBSP}{NBSP} ID/PP No. {NBSP}{NBSP}{NBSP}{NBSP}{NBSP} Mobile No. {header?.SalesRepMobileNo}
                                </td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            {/* ================= column headers ================= */}
                            <tr>
                                <td style={{ ...headCell, width: '50px' }}>Sr#</td>
                                <td style={{ ...headCell, width: '190px' }}>Item Number</td>
                                <td style={{ ...headCell, width: '250px' }} colSpan={2}>Description</td>
                                <td style={headCell}>No. of Pieces</td>
                                <td style={headCell}>Gold Weight Net (Grs)</td>
                                <td style={headCell}>Diamond Weight (Cts)</td>
                                <td style={headCell}>Stones Weight (Cts)</td>
                                <td style={headCell}>Semi-Precious Stone Weight (Cts)</td>
                                <td style={headCell}>Total Weight (Grs) Gross</td>
                                <td style={headCell}>Unit Price ({header?.CurrencyCode})</td>
                                <td style={headCell}>Amount ({header?.CurrencyCode})</td>
                                <td style={headCell}>Country of Origin</td>
                            </tr>

                            {/* ================= one row per job ================= */}
                            {jobs.map((e, i) => (
                                <tr key={i}>
                                    <td style={mid}>{i + 1}</td>
                                    <td style={mid}>{NBSP}{e?.SrJobno}/{e?.designno}</td>
                                    <td style={mid} colSpan={2}>
                                        {e?.MetalPurity}{e?.MetalColor} {e?.MetalType} {e?.Categoryname}
                                        {num(e?.totals?.diamonds?.Wt) > 0 && num(e?.totals?.colorstone?.Wt) > 0
                                            ? ` DIAMOND/COLOR STONE (${f3(e?.totals?.diamonds?.Wt)} ct)`
                                            : num(e?.totals?.diamonds?.Wt) > 0
                                            ? ` DIAMOND (${f3(e?.totals?.diamonds?.Wt)} ct)`
                                            : num(e?.totals?.colorstone?.Wt) > 0
                                            ? ' COLOR STONE'
                                            : ''}
                                    </td>
                                    <td style={mid}>{e?.Quantity}</td>
                                    <td style={mid}>{f3(e?.MetalDiaWt)}</td>
                                    <td style={mid}>{f3(e?.totals?.diamonds?.Wt)}</td>
                                    <td style={mid}>{f3(e?.totals?.colorstone?.Wt)}</td>
                                    <td style={mid}>{f3(e?.totals?.gemstone?.Wt)}</td>
                                    <td style={mid}>{f3(e?.grosswt)}</td>
                                    <td style={mid}>{f2(num(e?.TotalAmount) / (num(e?.Quantity) || 1))}</td>
                                    <td style={mid}>{f2(e?.TotalAmount)}</td>
                                    <td style={mid}>{header?.customercountry}</td>
                                </tr>
                            ))}

                            {/* ================= total CIF value ================= */}
                            <tr>
                                <td style={mid}></td>
                                <td style={mid}></td>
                                <td style={mid} colSpan={2}></td>
                                <td style={mid}></td>
                                <td style={mid}></td>
                                <td style={mid}></td>
                                <td style={mid}></td>
                                <td style={center} colSpan={2}>Total CIF Value :</td>
                                <td style={center}>{header?.CurrencyCode}</td>
                                <td style={mid}>{f2(sum((e) => e?.TotalAmount))}</td>
                                <td style={mid}></td>
                            </tr>

                            <tr>
                                <td colSpan={13} style={{ borderTop: '1px solid gray' }}></td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2}>Country of origin</td>
                                <td colSpan={5}>{header?.customercountry}</td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2}>Total Item :</td>
                                <td>{sum((e) => e?.Quantity)}</td>
                            </tr>
                            <tr>
                                <td colSpan={2}>Total Diamond Weight :</td>
                                <td>{f3(sum((e) => e?.totals?.diamonds?.Wt))}</td>
                            </tr>
                            <tr>
                                <td colSpan={2}>Total Stones Weight :</td>
                                <td>{f3(sum((e) => e?.totals?.colorstone?.Wt))}</td>
                            </tr>
                            <tr>
                                <td colSpan={2}>Total Semi-Precious Stones Weight :</td>
                                <td>{f3(sum((e) => e?.totals?.gemstone?.Wt))}</td>
                            </tr>
                            <tr>
                                <td colSpan={2}>Total Gold Weight :</td>
                                <td>{f3(sum((e) => e?.MetalDiaWt))}</td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2}>Total Gross Weight :</td>
                                <td>{f3(sum((e) => e?.grosswt))}</td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2}>SAY :</td>
                                <td colSpan={8}>{header?.CurrencyCode} {numberToWord(sum((e) => e?.TotalAmount))}</td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2} style={{ verticalAlign: 'top' }}>Remark :</td>
                                <td colSpan={11}>{header?.PrintRemark}</td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>
                            <tr>
                                <td></td>
                            </tr>
                            <tr>
                                <td></td>
                            </tr>
                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2}>Company Chop & Signature</td>
                            </tr>

                            <tr>
                                <td></td>
                            </tr>
                            <tr>
                                <td></td>
                            </tr>

                            <tr>
                                <td colSpan={2}>Name & Title</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
            )}
        </>
    );
};

export default SaleFormat1Excel;