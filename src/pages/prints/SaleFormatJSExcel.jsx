// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBmb3JtYXQganM=&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const num = (v) => Number(v) || 0;

// 3 decimals, blank when there is no value
const f3 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(3));

// js347_28102026100509  =>  invoiceNo (lower case) + DDMMYYYYHHMMSS
const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
    const d = new Date();
    return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

/**
 * Amount of one named charge (MINA / Fitting / HallMark) of a job, read from e.other_details
 *   [{ label: 'Mina Charges', value: 100 }, ...]
 *
 * !! CHECK THIS ONE: other_details was EMPTY in the sample data, so the key names below
 * (label / name / title  and  value / amount) are a guess. Change them if your array uses other keys.
 */
const getCharge = (e, nameRegex) => {
    const list = Array.isArray(e?.other_details) ? e.other_details : [];
    return list
        .filter((d) => nameRegex.test(String(d?.label ?? d?.name ?? d?.Name ?? d?.title ?? '')))
        .reduce((sum, d) => sum + num(d?.value ?? d?.amount ?? d?.Amount ?? d?.Value), 0);
};

// one excel row from one job, or from all jobs of a group job (they are added into one row)
const makeRow = (list) => {
    // the job whose SrJobno is the GroupJob is the main one (description / design / tunch come from it)
    const main = list.find((e) => e?.SrJobno === e?.GroupJob) ?? list[0];
    const sum = (fn) => list.reduce((s, e) => s + num(fn(e)), 0);

    return {
        description: main?.SrJobno,
        designNo: main?.designno,
        pcs: sum((e) => e?.Quantity),
        grossWt: sum((e) => e?.grosswt),
        netWt: sum((e) => e?.NetWt),
        tunch: main?.Tunch,
        minaCharges: sum((e) => getCharge(e, /mina/i)),
        fittingCharges: sum((e) => getCharge(e, /fitt?ing/i)),
        hallmarkCharges: sum((e) => getCharge(e, /hallmark/i)),
        pureWt: sum((e) => e?.PureNetWt),
        stoneAmount: sum((e) => e?.CsAmount),
        goldAmount: sum((e) => e?.MetalAmount),
        totalAmount: sum((e) => e?.TotalAmount),
    };
};

const SaleGoldSummaryExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [rows, setRows] = useState([]);           // one row per job (group jobs are merged into one row)
    const [totalRow, setTotalRow] = useState(null); // Total row
    const [taxRows, setTaxRows] = useState([]);     // CGST / SGST ... rows
    const [grandTotal, setGrandTotal] = useState(0);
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

        const allJobs = datas?.resultArray ?? [];

        // ---- normal jobs (SrNo order) first, group jobs after them
        const singleJobs = allJobs.filter((e) => !e?.GroupJob).sort((a, b) => num(a?.SrNo) - num(b?.SrNo));

        const groups = {}; // GroupJob -> [jobs]
        allJobs
            .filter((e) => e?.GroupJob)
            .forEach((e) => {
                if (!groups[e.GroupJob]) groups[e.GroupJob] = [];
                groups[e.GroupJob].push(e);
            });
        const groupJobs = Object.values(groups).sort(
            (a, b) => Math.min(...a.map((e) => num(e?.SrNo))) - Math.min(...b.map((e) => num(e?.SrNo)))
        );

        const rowArr = [...singleJobs.map((e) => makeRow([e])), ...groupJobs.map((list) => makeRow(list))].map(
            (r, i) => ({ srNo: i + 1, ...r })
        );

        // ---- Total row
        const total = {
            pcs: 0, grossWt: 0, netWt: 0,
            minaCharges: 0, fittingCharges: 0, hallmarkCharges: 0,
            pureWt: 0, stoneAmount: 0, goldAmount: 0, totalAmount: 0,
        };
        rowArr.forEach((r) => {
            total.pcs += r.pcs;
            total.grossWt += r.grossWt;
            total.netWt += r.netWt;
            total.minaCharges += r.minaCharges;
            total.fittingCharges += r.fittingCharges;
            total.hallmarkCharges += r.hallmarkCharges;
            total.pureWt += r.pureWt;
            total.stoneAmount += r.stoneAmount;
            total.goldAmount += r.goldAmount;
            total.totalAmount += r.totalAmount;
        });

        // ---- CGST / SGST rows, LESS and GRAND TOTAL
        const taxArr = (datas?.allTaxes ?? []).map((t) => ({
            name: `${t?.name} @`,
            per: t?.per,
            amount: num(t?.amountInNumber),
        }));
        const taxTotal = taxArr.reduce((s, t) => s + t.amount, 0);
        const addLess = num(datas?.header?.AddLess);

        setResult(datas);
        setRows(rowArr);
        setTotalRow(total);
        setTaxRows(taxArr);
        setGrandTotal(total.totalAmount + taxTotal + addLess);
    };

    // auto download once the table is rendered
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
                                <th>Description</th>
                                <th>DesignNo</th>
                                <th>PCS</th>
                                <th>GR Wt</th>
                                <th>NET Wt</th>
                                <th>Tunch</th>
                                <th>MINA CHARGES</th>
                                <th>Fitting CHARGES</th>
                                <th>HallMark CHARGES</th>
                                <th>PURE WT</th>
                                <th>STONE AMOUNT</th>
                                <th>GOLD AMOUNT</th>
                                <th>TOTAL AMOUNT</th>
                            </tr>
                        </thead>

                        <tbody>
                            {/* ================= job rows ================= */}
                            {rows.map((r, i) => (
                                <tr key={i}>
                                    <td>{r.srNo}</td>
                                    <td>{r.description}</td>
                                    <td>{r.designNo}</td>
                                    <td>{f3(r.pcs)}</td>
                                    <td>{f3(r.grossWt)}</td>
                                    <td>{f3(r.netWt)}</td>
                                    <td>{f3(r.tunch)} %</td>
                                    <td>{f3(r.minaCharges)}</td>
                                    <td>{f3(r.fittingCharges || '')}</td>
                                    <td>{f3(r.hallmarkCharges)}</td>
                                    <td>{f3(r.pureWt)}</td>
                                    <td>{f3(r.stoneAmount)}</td>
                                    <td>{f3(r.goldAmount)}</td>
                                    <td>{f3(r.totalAmount)}</td>
                                </tr>
                            ))}

                            {/* ================= total row ================= */}
                            {totalRow && (
                                <tr>
                                    <td></td>
                                    <td><b>Total</b></td>
                                    <td></td>
                                    <td>{f3(totalRow.pcs)}</td>
                                    <td>{f3(totalRow.grossWt)}</td>
                                    <td>{f3(totalRow.netWt)}</td>
                                    <td></td>
                                    <td>{f3(totalRow.minaCharges)}</td>
                                    <td>{f3(totalRow.fittingCharges)}</td>
                                    <td>{f3(totalRow.hallmarkCharges)}</td>
                                    <td>{f3(totalRow.pureWt)}</td>
                                    <td>{f3(totalRow.stoneAmount)}</td>
                                    <td>{f3(totalRow.goldAmount)}</td>
                                    <td>{f3(totalRow.totalAmount)}</td>
                                </tr>
                            )}

                            {/* ================= CGST / SGST ================= */}
                            {taxRows.map((t, i) => (
                                <tr key={i}>
                                    <td>{t.name}</td>
                                    <td>{t.per}</td>
                                    <td></td>
                                    <td>{f3(t.amount)}</td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                </tr>
                            ))}

                            {/* ================= LESS ================= */}
                            <tr>
                                <td>LESS</td>
                                <td></td>
                                <td></td>
                                <td>{f3(result?.header?.AddLess)}</td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                            </tr>

                            {/* ================= GRAND TOTAL ================= */}
                            <tr>
                                <td>GRAND TOTAL</td>
                                <td></td>
                                <td></td>
                                <td>{f3(grandTotal)}</td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
                                <td></td>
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

export default SaleGoldSummaryExcel;