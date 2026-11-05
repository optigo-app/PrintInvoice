// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&fdate=MjAyOC0wMS0wMQ==&tdate=MjAyOC0wMS0zMQ==&evn=U2FsZXM=&pnm=c2FsZSBleGNlbCAx&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvT3JkZXJTYWxlX0pzb24=&etp=ZXhjZWw=&ctv=NzE=

import React, { useRef } from 'react';
import { useEffect } from 'react';
import { useState } from 'react';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { apiCall, checkMsg, fixedValues, formatAmount, handleImageError, isObjectEmpty, NumberWithCommas, saleTallyApiCall } from '../../GlobalFunctions';
import Loader from '../../components/Loader';

const SaleExcel2 = ({ urls, token, printName, evn, ApiVer, fdate, tdate }) => {
    const [result, setResult] = useState(null);
    const [loader, setLoader] = useState(true);
    const [msg, setMsg] = useState("");

    const hasDownloadedRef = useRef(false);
    useEffect(() => {
        if (!loader && result && !hasDownloadedRef.current) {
            const btn = document.getElementById('test-table-xls-button');
            if (btn) {
                hasDownloadedRef.current = true;
                btn.click();
            }
        }
    }, [loader, result]);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await saleTallyApiCall(
                    urls,
                    token,
                    printName,
                    evn,
                    ApiVer,
                    fdate,
                    tdate
                );

                if (data?.Status === "200") {
                    if (data?.Status === "200") {
                        const isEmpty = isObjectEmpty(data?.Data);
                        if (!isEmpty) {
                            loadData(data?.Data);
                        } else {
                            loadData({
                                ...data?.Data,
                                BillPrint_Json: []
                            });
                        }
                        setLoader(false);
                    } else {
                        setLoader(false);
                        const err = checkMsg(data?.Message);
                        setMsg(err);
                    }
                } else {
                    loadData({
                        ...data?.Data,
                        BillPrint_Json: []
                    });
                    setLoader(false);
                    const err = checkMsg(data?.Message);
                    setMsg(err);
                }

            } catch (error) {
                console.log(error);
            }
        };
        sendData();
    }, []);

    function loadData(data) {
        setResult(data || { BillPrint_Json: [] });
        // setTimeout(() => {
        //     const button = document.getElementById('test-table-xls-button');
        //     if (button) button.click();
        // }, 300);
    }


    const FntStyl = {
        fontFamily: "calibri, sans-serif",
    }
    const txtCenter = {
        textAlign: "center",
        verticalAlign: "middle",
    };
    const brRight = {
        borderRight: "0.5px solid #000000",
    };
    const brBotm = {
        borderBottom: "0.5px solid #000000",
    };
    const brBotmThick = {
        borderBottom: "1px solid #000000",
    };
    const hdSty = {
        color: "black"
    };
    const decodedValue = atob(printName);
    const shouldHide = decodedValue !== "Invoice Excel V1";

    const isLastOfInvoice = (currentIndex) => {
        if (!result?.BillPrint_Json) return false;
        const currentInvoice = result.BillPrint_Json[currentIndex]?.InvoiceNo;
        const nextInvoice = result.BillPrint_Json[currentIndex + 1]?.InvoiceNo;
        return currentInvoice !== nextInvoice;
    };

    const getRowSpan = (currentIndex) => {
        if (!result?.BillPrint_Json) return 1;
        const currentInvoice = result.BillPrint_Json[currentIndex]?.InvoiceNo;
        let count = 1;
        for (let i = currentIndex + 1; i < result.BillPrint_Json.length; i++) {
            if (result.BillPrint_Json[i]?.InvoiceNo === currentInvoice) {
                count++;
            } else {
                break;
            }
        }
        return count;
    };

    return (
        <>
            {/* {loader ? <Loader /> : msg === "" ?
                <> */}
            <ReactHTMLTableToExcel
                id="test-table-xls-button"
                className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                table="table-to-xls"
                filename={shouldHide ? (`SaleExcel1${result?.header?.InvoiceNo}_${Date.now()}`) : (`SaleExcel1${result?.header?.InvoiceNo}_${Date.now()}`)}
                sheet="tablexls"
                buttonText="Download as XLS" />
            {/* <table id="table-to-xls"> */}
            <table id="table-to-xls" className=''>
                <tbody>
                    <tr>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>PARTICULAR</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>BILLNO</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>ITEMID</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>ITEMNAME</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>TAGNO</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>HSN</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>PCS</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>GRSWT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>NETWT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>TAGTYPE</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>WESTAGE</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>MC</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>RATE</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>AMOUNT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>Discount</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>SGST</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>CGST</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>IGST</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>GST</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>TCS</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>TDS</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>Add/ Less</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>TOTAL</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNNAME</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNPCS</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNWT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNRATE</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNAMT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIANAME</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIAPCS</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIAWT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIARATE</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIAAMT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNCRT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>STNGRM</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIACRT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>CSAMT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>DIAAMT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>OTHERAMT</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>CUSTOMER</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>PANNO</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>GSTNO</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>PHONENO</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>ADDRESS1</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>ADDRESS2</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>ADDRESS3</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>AREA</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>CITY</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>COSTNAME</th>
                        <th width={100} style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}>EMPNAME</th>
                    </tr>
                    {result?.BillPrint_Json?.map((e, i) => {
                        const prevInvoiceNo = result?.BillPrint_Json[i - 1]?.InvoiceNo;
                        const isSameInvoice = prevInvoiceNo === e?.InvoiceNo;
                        const isLastRow = isLastOfInvoice(i);
                        const rowSpan = 1;
                        const mergedCellStyle = {
                            ...brRight,
                            ...brBotmThick,
                            ...txtCenter,
                        };
                        const itemCellStyle = {
                            ...brRight,
                            ...txtCenter,
                            ...(isLastRow ? brBotmThick : {})
                        };

                        return (
                            <tr key={i}>

                                <td rowSpan={rowSpan} style={mergedCellStyle}>{i + 1}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.InvoiceNo}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.designno}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{ }</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.SrJobno}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.HSNNo}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.grosswt}</td>

                                <td style={itemCellStyle}>{e?.NetWt}</td>
                                <td style={itemCellStyle}>{e?.MetalPurity}</td>
                                <td style={itemCellStyle}>{e?.Wastage}</td>


                                <td style={itemCellStyle}> </td>
                                <td style={itemCellStyle}> </td>
                                <td style={itemCellStyle}> </td>

                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.DiscountAmt}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.TotalSGSTAmount}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.TotalCGSTAmount}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.TotalIGSTAmount}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.TotalIGSTAmount + e?.TotalSGSTAmount + e?.TotalCGSTAmount}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.TotalAmount}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}></td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.cswt?.toFixed(3)}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.cswt / 5?.toFixed(3)}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}>{e?.diawt / 5?.toFixed(3)}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> {e?.OtherCharges}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> {e?.CustName}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> {e?.CustPanno}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> {e?.CustGstNo}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> {e?.CompanyCity}</td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>
                                <td rowSpan={rowSpan} style={mergedCellStyle}> </td>

                            </tr>
                        );
                    })}
                </tbody>
            </table>
            {/* </>
                : <p className='text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto'>{msg}</p>} */}
        </>
    )
}

export default SaleExcel2;