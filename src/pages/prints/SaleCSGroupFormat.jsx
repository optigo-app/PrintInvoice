// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=U2FsZUNTR3JvdXBGb3JtYXQ=&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=


import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';


const SORT_RATES_NUMERIC = false;

const num = (v) => Number(v) || 0;


const f3 = (v) => (v === null || v === undefined || v === '' ? '' : Number(v).toFixed(3));

const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
    const d = new Date();
    return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

const SaleCSGroupFormat = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [rates, setRates] = useState([]);       // distinct diamond rates -> D WT/D RATE/D AMT blocks
    const [rows, setRows] = useState([]);         // one row per resultArray item
    const [totalRow, setTotalRow] = useState(null);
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

       
        const rateSet = new Set();
        datas?.resultArray?.forEach((e) => {
            e?.diamonds?.forEach((d) => rateSet.add(num(d?.Rate)));
        });
        const rateList = SORT_RATES_NUMERIC
            ? [...rateSet].sort((a, b) => a - b)
            : [...rateSet].sort(); 

       
        const sortedArr = [...(datas?.resultArray ?? [])].sort((a, b) => num(a?.SrNo) - num(b?.SrNo));

        const rowArr = sortedArr.map((e) => {
            
            const groups = rateList.map(() => null);
            e?.diamonds?.forEach((d) => {
                const k = rateList.indexOf(num(d?.Rate));
                if (!groups[k]) groups[k] = { wt: 0, amt: 0 };
                groups[k].wt += num(d?.Wt);
                groups[k].amt += num(d?.Amount);
            });

            return {
                SrNo: e?.SrNo,
                Itemno: e?.Categoryname,
                LineId: e?.lineid,
                Tag: e?.SrJobno,
                Pcs: num(e?.Quantity),
                GrWt: num(e?.grosswt),
                groups,
                NtWt: num(e?.MetalDiaWt),
                FinePer: num(e?.Tunch),
                FineWt: num(e?.PureNetWt),
                GoldAmt: num(e?.MetalAmount),
                StoneAmt: num(e?.DiamondAmount) + num(e?.CsAmount),
                McRate: num(e?.MaKingCharge_Unit),
                McAmt: num(e?.MakingAmount),
                Total: num(e?.UnitCostWithDiscount ?? e?.TotalAmount),
                HUID: e?.HUID,
                CertRemark: e?.CertRemark,
            };
        });

      
        const tot = {
            Pcs: 0, GrWt: 0, NtWt: 0, FineWt: 0, GoldAmt: 0, StoneAmt: 0, McRate: 0, McAmt: 0, Total: 0,
            groups: rateList.map(() => ({ wt: 0, amt: 0 })),
        };
        rowArr.forEach((r) => {
            tot.Pcs += r.Pcs;
            tot.GrWt += r.GrWt;
            tot.NtWt += r.NtWt;
            tot.FineWt += r.FineWt;
            tot.GoldAmt += r.GoldAmt;
            tot.StoneAmt += r.StoneAmt;
            tot.McRate += r.McRate;
            tot.McAmt += r.McAmt;
            tot.Total += r.Total;
            r.groups.forEach((g, k) => {
                if (g) {
                    tot.groups[k].wt += g.wt;
                    tot.groups[k].amt += g.amt;
                }
            });
        });

        setResult(datas);
        setRates(rateList);
        setRows(rowArr);
        setTotalRow(tot);
    };

   
    useEffect(() => {
        if (!loader && msg === '' && totalRow) {
            const t = setTimeout(() => {
                const button = document.getElementById('test-table-xls-button');
                if (button) button.click();
            }, 500);
            return () => clearTimeout(t);
        }
    }, [loader, msg, totalRow]);

    const invNo = `${result?.header?.InvoiceNo ?? invoiceNo ?? ''}`.toLowerCase();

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
                        filename={`${invNo}_${getStamp()}`}
                        sheet={invNo || 'sheet1'}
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
                                {rates.map((_, k) => (
                                    <React.Fragment key={k}>
                                        <th>{`D WT${k === 0 ? '' : k}`}</th>
                                        <th>{`D RATE${k === 0 ? '' : k}`}</th>
                                        <th>{`D AMT${k === 0 ? '' : k}`}</th>
                                    </React.Fragment>
                                ))}
                                <th>NtWt</th>
                                <th>Fine %</th>
                                <th>FineWt</th>
                                <th>GoldAmt</th>
                                <th>STONEAMT</th>
                                <th>McRate</th>
                                <th>McAmt</th>
                                <th>Total</th>
                                <th>HUIDNO</th>
                                <th>Certificate</th>
                                <th>Remarks</th>
                            </tr>
                        </thead>

                        <tbody>
                            {rows.map((r, i) => (
                                <tr key={i}>
                                    <td>{r.SrNo}</td>
                                    <td>{r.Itemno}</td>
                                    <td>{r.LineId}</td>
                                    <td>{r.Tag}</td>
                                    <td>{r.Pcs}</td>
                                    <td>{f3(r.GrWt)}</td>
                                    {r.groups.map((g, k) => (
                                        <React.Fragment key={k}>
                                            <td>{g ? f3(g.wt) : ''}</td>
                                            <td>{g ? f3(rates[k]) : ''}</td>
                                            <td>{g ? f3(g.amt) : ''}</td>
                                        </React.Fragment>
                                    ))}
                                    <td>{f3(r.NtWt)}</td>
                                    <td>{f3(r.FinePer)}</td>
                                    <td>{f3(r.FineWt)}</td>
                                    <td>{f3(r.GoldAmt)}</td>
                                    <td>{f3(r.StoneAmt)}</td>
                                    <td>{f3(r.McRate)}</td>
                                    <td>{f3(r.McAmt)}</td>
                                    <td>{f3(r.Total)}</td>
                                    <td>{r.HUID}</td>
                                    <td>{r.CertRemark}</td>
                                </tr>
                            ))}

                            {/* total row */}
                            {totalRow && (
                                <tr>
                                    <td></td>
                                    <td><b>Total</b></td>
                                    <td></td>
                                    <td></td>
                                    <td>{totalRow.Pcs}</td>
                                    <td>{f3(totalRow.GrWt)}</td>
                                    {totalRow.groups.map((g, k) => (
                                        <React.Fragment key={k}>
                                            <td>{f3(g.wt)}</td>
                                            <td></td>
                                            <td>{f3(g.amt)}</td>
                                        </React.Fragment>
                                    ))}
                                    <td>{f3(totalRow.NtWt)}</td>
                                    <td></td>
                                    <td>{f3(totalRow.FineWt)}</td>
                                    <td>{f3(totalRow.GoldAmt)}</td>
                                    <td>{f3(totalRow.StoneAmt)}</td>
                                    <td>{f3(totalRow.McRate)}</td>
                                    <td>{f3(totalRow.McAmt)}</td>
                                    <td>{f3(totalRow.Total)}</td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
            )}
        </>
    );
};

export default SaleCSGroupFormat;