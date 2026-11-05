
// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=cGFja2luZyBsaXN0MSBleGNlbA==&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';


const DIVIDE_BY_EXCH_RATE = false;

const NBSP = '\u00A0';
const HEAD_BG = '#808080'; 
const SUB_BG = '#DFDFDF';  
const mid = { verticalAlign: 'middle' };

const num = (v) => Number(v) || 0;

const f3 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(3));
const f2 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(2));


const getFileName = () => {
    const d = new Date();
    const stamp = `${d.getDate()}${d.getMonth() + 1}${d.getFullYear()}${d.getHours()}${d.getMinutes()}${d.getSeconds()}${d.getMilliseconds()}`;
    return `Packing_${stamp}_${Math.floor(100 + Math.random() * 900)}`;
};


const mergeStones = (list, exch) => {
    const out = [];
    list.forEach((d) => {
        const key = [d?.ShapeName, d?.QualityName, d?.Colorname, d?.SizeName, num(d?.Rate)].join('|');
        const found = out.find((o) => o.key === key);
        if (!found) {
            out.push({
                key,
                shape: d?.ShapeName,
                quality: d?.QualityName,
                size: d?.SizeName,
                pcs: num(d?.Pcs),
                wt: num(d?.Wt),
                rate: num(d?.Rate) / exch,
                amt: num(d?.Amount) / exch,
            });
        } else {
            found.pcs += num(d?.Pcs);
            found.wt += num(d?.Wt);
            found.amt += num(d?.Amount) / exch;
        }
    });
    return out;
};


const getCharge = (e, nameRegex) => {
    const list = Array.isArray(e?.other_details) ? e.other_details : [];
    return list
        .filter((d) => nameRegex.test(String(d?.label ?? d?.name ?? d?.Name ?? d?.title ?? '')))
        .reduce((sum, d) => sum + num(d?.value ?? d?.amount ?? d?.Amount ?? d?.Value), 0);
};

const PackingListExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);           
    const [rows, setRows] = useState([]);                 
    const [totalRow, setTotalRow] = useState(null);       
    const [categories, setCategories] = useState([]);     
    const [categoryTotal, setCategoryTotal] = useState(null);
    const [fileName] = useState(getFileName);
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

        const exch = DIVIDE_BY_EXCH_RATE ? num(datas?.header?.CurrencyExchRate) || 1 : 1;

       
        const sortedJobs = [...(datas?.resultArray ?? [])].sort((a, b) => num(a?.SrNo) - num(b?.SrNo));

        const rowArr = [];      
        const catObj = {};      
        const total = {
            qty: 0, grossWt: 0, netWt: 0, goldAmt: 0,
            diaPcs: 0, diaWt: 0, diaAmt: 0,
            csPcs: 0, csWt: 0,
            studding: 0, labour: 0, totalValue: 0, grandValue: 0,
        };

        sortedJobs.forEach((e, jobIndex) => {
             
            const lines = e?.diamond_colorstone_misc ?? [];
            const diaRows = mergeStones(
                (lines.length ? lines : e?.diamonds ?? []).filter((d) => d?.MasterManagement_DiamondStoneTypeid === 1),
                exch
            );
            const csRows = mergeStones(
                lines.filter((d) => d?.MasterManagement_DiamondStoneTypeid === 2),
                exch
            );

            const diaT = e?.totals?.diamonds ?? {};
            const csT = e?.totals?.colorstone ?? {};

            // amounts of this job
            const metalAmt = num(e?.MetalAmount) / exch;
            const stoneAmt = (num(diaT?.Amount) + num(csT?.Amount)) / exch;
            const labourAmt = num(e?.MakingAmount) / exch;
            const totalValue = metalAmt + stoneAmt + labourAmt;

            // other amounts (Other Amt | Other Charges | Hallmark | Certification | Stamping)
            const otherAmt = num(e?.MiscAmount) / exch;
            const otherCharges = num(e?.OtherCharges) / exch;
            const hallmarkCharges = getCharge(e, /hallmark/i) / exch;
            const certCharges = getCharge(e, /certif/i) / exch;
            const stampCharges = getCharge(e, /stamp/i) / exch;

            const grandValue = totalValue + otherAmt + otherCharges + hallmarkCharges + certCharges + stampCharges;

         
            const len = Math.max(diaRows.length, csRows.length, 1);

            Array.from({ length: len }).forEach((_, i) => {
                const first = i === 0;
                const dia = diaRows[i];
                const cs = csRows[i];

                rowArr.push({
                    // ---- product description
                    srNo: first ? e?.SrNo : '',
                    category: first ? e?.Categoryname : '',
                    jobNo: first ? `${e?.SrJobno}${NBSP}` : NBSP,
                    huid: first ? e?.HUID : '',
                    designNo: first ? e?.designno : '',
                    lineId: first ? e?.lineid : '',
                    po: first ? e?.PO : '',

                    // ---- gold
                    qty: first ? e?.Quantity : '',
                    karat: first ? e?.MetalPurity : '',
                    colour: first ? e?.MetalColor : '',
                    grossWt: first ? e?.grosswt : '',
                    netWt: first ? e?.NetWt : '',
                    metalRate: first ? num(e?.primary_metal_rate ?? e?.metal_rate) / exch : '',
                    metalAmt: first ? metalAmt : '',
                    lossWt: first ? e?.LossWt : '',
                    lossAmt: first ? num(e?.LossAmt) / exch : '',

                    // ---- diamond (total wt / amt only on the first row, amt blank when 0)
                    diaShape: dia?.shape ?? '',
                    diaQuality: dia?.quality ?? '',
                    diaSize: dia ? `${dia.size}${NBSP}` : NBSP,
                    diaPcs: dia ? dia.pcs : '',
                    diaWt: dia ? dia.wt : '',
                    diaRate: dia ? dia.rate : '',
                    diaAmt: dia ? dia.amt : '',
                    diaTotalWt: first && diaRows.length ? diaT?.Wt : '',
                    diaTotalAmt: first && diaRows.length ? num(diaT?.Amount) / exch || '' : '',

                    // ---- colour stone
                    csShape: cs?.shape ?? '',
                    csQuality: cs?.quality ?? '',
                    csSize: cs ? `${cs.size}${NBSP}` : NBSP,
                    csPcs: cs ? cs.pcs : '',
                    csWt: cs ? cs.wt : '',
                    csRate: cs ? cs.rate : '',
                    csAmt: cs ? cs.amt : '',
                    csTotalWt: first && csRows.length ? csT?.Wt : '',
                    csTotalAmt: first && csRows.length ? num(csT?.Amount) / exch || '' : '',

                    // ---- value columns
                    studdingValue: first ? stoneAmt || '' : '',
                    labourRate: first ? num(e?.MaKingCharge_Unit) / exch : '',
                    labourAmt: first ? labourAmt : '',
                    totalValue: first ? totalValue : '',
                    otherAmt: first ? otherAmt : '',
                    otherCharges: first ? otherCharges || '' : '',   // blank when 0 (as in the excel)
                    hallmarkCharges: first ? hallmarkCharges : '',
                    certCharges: first ? certCharges : '',
                    stampCharges: first ? stampCharges : '',
                    grandValue: first ? grandValue : '',
                });
            });

            // blank row between two jobs (not after the last job)
            if (jobIndex !== sortedJobs.length - 1) {
                rowArr.push({ spacer: true });
            }

            // ---- grand total
            total.qty += num(e?.Quantity);
            total.grossWt += num(e?.grosswt);
            total.netWt += num(e?.NetWt);
            total.goldAmt += metalAmt;
            total.diaPcs += num(diaT?.Pcs);
            total.diaWt += num(diaT?.Wt);
            total.diaAmt += num(diaT?.Amount) / exch;
            total.csPcs += num(csT?.Pcs);
            total.csWt += num(csT?.Wt);
            total.studding += stoneAmt;
            total.labour += labourAmt;
            total.totalValue += totalValue;
            total.grandValue += grandValue;

            // ---- category wise summary
            const catName = e?.Categoryname ?? '';
            if (!catObj[catName]) {
                catObj[catName] = { name: catName, pcs: 0, designs: new Set(), net: 0, pure: 0, diaWt: 0, csWt: 0, amt: 0 };
            }
            catObj[catName].pcs += num(e?.Quantity);
            catObj[catName].designs.add(e?.designno);
            catObj[catName].net += num(e?.NetWt);
            catObj[catName].pure += num(e?.PureNetWt);
            catObj[catName].diaWt += num(diaT?.Wt);
            catObj[catName].csWt += num(csT?.Wt);
            catObj[catName].amt += grandValue;
        });

        // category rows sorted by name + their total
        const catArr = Object.values(catObj)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => ({ ...c, uniqueDesign: c.designs.size }));

        const catTotal = catArr.reduce(
            (a, c) => ({
                pcs: a.pcs + c.pcs,
                uniqueDesign: a.uniqueDesign + c.uniqueDesign,
                net: a.net + c.net,
                pure: a.pure + c.pure,
                diaWt: a.diaWt + c.diaWt,
                csWt: a.csWt + c.csWt,
                amt: a.amt + c.amt,
            }),
            { pcs: 0, uniqueDesign: 0, net: 0, pure: 0, diaWt: 0, csWt: 0, amt: 0 }
        );

        setResult(datas);
        setRows(rowArr);
        setTotalRow(total);
        setCategories(catArr);
        setCategoryTotal(catTotal);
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

    const header = result?.header;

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
                        filename={fileName}
                        sheet={fileName}
                        buttonText="Download as XLS"
                    />

                    <table id="table-to-xls">
                        <tbody>
                            {/* ================= Bill To | Ship To | Lot / Invoice / Date  (19 + 16 + 9 = 44 columns) ================= */}
                            <tr>
                                <td colSpan={19}>
                                    <table>
                                        <tbody>
                                            <tr><td colSpan={19}>{header?.lblBillTo}</td></tr>
                                            <tr><td colSpan={19}>{header?.customerfirmname}</td></tr>
                                            <tr><td colSpan={19}>{header?.customerAddress1}</td></tr>
                                            <tr><td colSpan={19}>{header?.customerAddress2}</td></tr>
                                            <tr><td colSpan={19}>{header?.customercity1}{header?.customerpincode}</td></tr>
                                            <tr><td colSpan={19}>{header?.customeremail1}</td></tr>
                                            <tr><td colSpan={19}>{header?.vat_cst_pan}</td></tr>
                                            <tr><td colSpan={19}>{header?.Cust_CST_STATE}-{header?.Cust_CST_STATE_No}</td></tr>
                                        </tbody>
                                    </table>
                                </td>
                                <td colSpan={16}>
                                    <table>
                                        <tbody>
                                            <tr><td colSpan={16}>Ship To,</td></tr>
                                            <tr><td colSpan={16}>{header?.customerfirmname}</td></tr>
                                            <tr><td colSpan={16}>{(header?.address ?? []).join('\n')}</td></tr>
                                        </tbody>
                                    </table>
                                </td>
                                <td colSpan={9}>
                                    <table>
                                        <tbody>
                                            <tr>
                                                <td colSpan={6}>LOT NO: </td>
                                                <td colSpan={3}></td>
                                            </tr>
                                            <tr>
                                                <td colSpan={6}>Invoice NO: </td>
                                                <td colSpan={3}>{header?.InvoiceNo}</td>
                                            </tr>
                                            <tr>
                                                <td colSpan={6}>Date: </td>
                                                <td colSpan={3}>{header?.EntryDate}{NBSP}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </td>
                            </tr>
                            <tr></tr>

                            {/* ================= column headers ================= */}
                            <tr>
                                <td bgColor={HEAD_BG} colSpan={7} align="center" style={mid}>Product Description</td>
                                <td bgColor={HEAD_BG} colSpan={9} align="center" style={mid}>Gold (gm)</td>
                                <td bgColor={HEAD_BG} colSpan={9} align="center" style={mid}>Diamond (cts)</td>
                                <td bgColor={HEAD_BG} colSpan={9} align="center" style={mid}>Colour Stone (cts)</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Studdying Value</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Labour Rate</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Labour Value</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Total Value</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Other Amt</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Other Charges</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Hallmark Charges</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Certification Charges</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Stamping Charges</td>
                                <td bgColor={HEAD_BG} rowSpan={2} align="center" style={mid}>Grand Value</td>
                            </tr>
                            <tr>
                                {/* product description (7) */}
                                <td bgColor={SUB_BG}>Sr No.</td>
                                <td bgColor={SUB_BG}>Product</td>
                                <td bgColor={SUB_BG}>Job No.</td>
                                <td bgColor={SUB_BG}>HUID</td>
                                <td bgColor={SUB_BG}>Design Code</td>
                                <td bgColor={SUB_BG}>GoFibo Sku</td>
                                <td bgColor={SUB_BG}>Purchase Order No</td>
                                {/* gold (9) */}
                                <td bgColor={SUB_BG}>Qty</td>
                                <td bgColor={SUB_BG}>Karat</td>
                                <td bgColor={SUB_BG}>Colour</td>
                                <td bgColor={SUB_BG}>Gross Wt</td>
                                <td bgColor={SUB_BG}>Net Wt</td>
                                <td bgColor={SUB_BG}>Rate</td>
                                <td bgColor={SUB_BG}>Amount</td>
                                <td bgColor={SUB_BG}>Gold Loss Wt</td>
                                <td bgColor={SUB_BG}>Gold Loss Amount</td>
                                {/* diamond (9) */}
                                <td bgColor={SUB_BG}>Shape</td>
                                <td bgColor={SUB_BG}>Quality</td>
                                <td bgColor={SUB_BG}>Size</td>
                                <td bgColor={SUB_BG}>Pcs</td>
                                <td bgColor={SUB_BG}>Weight</td>
                                <td bgColor={SUB_BG}>Rate</td>
                                <td bgColor={SUB_BG}>Amount</td>
                                <td bgColor={SUB_BG}>Total Wt.</td>
                                <td bgColor={SUB_BG}>Total Amt.</td>
                                {/* colour stone (9) */}
                                <td bgColor={SUB_BG}>Shape</td>
                                <td bgColor={SUB_BG}>Quality</td>
                                <td bgColor={SUB_BG}>Size</td>
                                <td bgColor={SUB_BG}>Pcs</td>
                                <td bgColor={SUB_BG}>Weight</td>
                                <td bgColor={SUB_BG}>Rate</td>
                                <td bgColor={SUB_BG}>Amount</td>
                                <td bgColor={SUB_BG}>Total Wt.</td>
                                <td bgColor={SUB_BG}>Total Amt.</td>
                            </tr>

                            {/* ================= job rows ================= */}
                            {rows.map((r, i) =>
                                r.spacer ? (
                                    <tr key={i}>
                                        <td></td>
                                        <td></td>
                                    </tr>
                                ) : (
                                    <tr key={i}>
                                        {/* product description (7) */}
                                        <td style={mid}>{r.srNo}</td>
                                        <td style={mid}>{r.category}</td>
                                        <td style={mid}>{r.jobNo}</td>
                                        <td style={mid}>{r.huid}</td>
                                        <td style={mid}>{r.designNo}</td>
                                        <td style={mid}>{r.lineId}</td>
                                        <td style={mid}>{r.po}</td>
                                        {/* gold (9) */}
                                        <td style={mid}>{r.qty}</td>
                                        <td style={mid}>{r.karat}</td>
                                        <td style={mid}>{r.colour}</td>
                                        <td style={mid}>{f3(r.grossWt)}</td>
                                        <td style={mid}>{f3(r.netWt)}</td>
                                        <td style={mid}>{f2(r.metalRate)}</td>
                                        <td style={mid}>{f2(r.metalAmt)}</td>
                                        <td style={mid}>{f3(r.lossWt)}</td>
                                        <td style={mid}>{f2(r.lossAmt)}</td>
                                        {/* diamond (9) */}
                                        <td style={mid}>{r.diaShape}</td>
                                        <td style={mid}>{r.diaQuality}</td>
                                        <td style={mid}>{r.diaSize}</td>
                                        <td style={mid}>{r.diaPcs}</td>
                                        <td style={mid}>{f3(r.diaWt)}</td>
                                        <td style={mid}>{f2(r.diaRate)}</td>
                                        <td style={mid}>{f2(r.diaAmt)}</td>
                                        <td style={mid}>{f3(r.diaTotalWt)}</td>
                                        <td style={mid}>{f2(r.diaTotalAmt)}</td>
                                        {/* colour stone (9) */}
                                        <td style={mid}>{r.csShape}</td>
                                        <td style={mid}>{r.csQuality}</td>
                                        <td style={mid}>{r.csSize}</td>
                                        <td style={mid}>{r.csPcs}</td>
                                        <td style={mid}>{f3(r.csWt)}</td>
                                        <td style={mid}>{f2(r.csRate)}</td>
                                        <td style={mid}>{f2(r.csAmt)}</td>
                                        <td style={mid}>{f3(r.csTotalWt)}</td>
                                        <td style={mid}>{f2(r.csTotalAmt)}</td>
                                        {/* value columns (10) */}
                                        <td style={mid}>{f2(r.studdingValue)}</td>
                                        <td style={mid}>{f2(r.labourRate)}</td>
                                        <td style={mid}>{f2(r.labourAmt)}</td>
                                        <td style={mid}>{f2(r.totalValue)}</td>
                                        <td style={mid}>{f2(r.otherAmt)}</td>
                                        <td style={mid}>{f2(r.otherCharges)}</td>
                                        <td style={mid}>{f2(r.hallmarkCharges)}</td>
                                        <td style={mid}>{f2(r.certCharges)}</td>
                                        <td style={mid}>{f2(r.stampCharges)}</td>
                                        <td style={mid}>{f2(r.grandValue)}</td>
                                    </tr>
                                )
                            )}

                            {/* ================= grand total row ================= */}
                            {totalRow && (
                                <tr>
                                    {/* product description (7) */}
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    {/* gold (9) */}
                                    <td bgColor={SUB_BG}>{f3(totalRow.qty)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.grossWt)}</td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.netWt)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f2(totalRow.goldAmt)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    {/* diamond (9) */}
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.diaPcs)}</td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.diaWt)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f2(totalRow.diaAmt)}</td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.diaWt)}</td>
                                    <td bgColor={SUB_BG}>{f2(totalRow.diaAmt)}</td>
                                    {/* colour stone (9) */}
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.csPcs)}</td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.csWt)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f3(totalRow.csWt)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    {/* value columns (10) : studding | labour rate | labour value | total value | other amt | other charges | hallmark | certification | stamping | grand */}
                                    <td bgColor={SUB_BG}>{f2(totalRow.studding)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f2(totalRow.labour)}</td>
                                    <td bgColor={SUB_BG}>{f2(totalRow.totalValue)}</td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}></td>
                                    <td bgColor={SUB_BG}>{f2(totalRow.grandValue)}</td>
                                </tr>
                            )}

                            {/* 4 blank rows */}
                            <tr><td></td><td></td></tr>
                            <tr><td></td><td></td></tr>
                            <tr><td></td><td></td></tr>
                            <tr><td></td><td></td></tr>

                            {/* ================= category wise summary ================= */}
                            <tr>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Product</td>
                                <td bgColor={HEAD_BG} colSpan={1} align="center" style={mid}>Pieces</td>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Unique Design</td>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Net Weight</td>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Gold 24K</td>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Diamond Wt.</td>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Cst. Wt</td>
                                <td bgColor={HEAD_BG} colSpan={2} align="center" style={mid}>Amount</td>
                            </tr>

                            {categories.map((c, i) => (
                                <tr key={i}>
                                    <td colSpan={2}>{c.name}</td>
                                    <td colSpan={1}>{c.pcs}</td>
                                    <td colSpan={2}>{c.uniqueDesign}</td>
                                    <td colSpan={2}>{c.net}</td>
                                    <td colSpan={2}>{c.pure}</td>
                                    <td colSpan={2}>{c.diaWt}</td>
                                    <td colSpan={2}>{c.csWt}</td>
                                    <td colSpan={2}>{f2(c.amt)}</td>
                                </tr>
                            ))}

                            {categoryTotal && (
                                <tr>
                                    <td bgColor={SUB_BG} colSpan={2}>Total</td>
                                    <td bgColor={SUB_BG} colSpan={1}>{categoryTotal.pcs}</td>
                                    <td bgColor={SUB_BG} colSpan={2}>{categoryTotal.uniqueDesign}</td>
                                    <td bgColor={SUB_BG} colSpan={2}>{f3(categoryTotal.net)}</td>
                                    <td bgColor={SUB_BG} colSpan={2}>{f3(categoryTotal.pure)}</td>
                                    <td bgColor={SUB_BG} colSpan={2}>{f3(categoryTotal.diaWt)}</td>
                                    <td bgColor={SUB_BG} colSpan={2}>{Number(categoryTotal.csWt.toFixed(3))}</td>
                                    <td bgColor={SUB_BG} colSpan={2}>{f2(categoryTotal.amt)}</td>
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

export default PackingListExcel;