// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBmb3JtYXQgQ0wgUmVwYWly&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

// ---------- small helpers ----------
const num = (v) => Number(v) || 0;
const f3 = (v) => num(v).toFixed(3);
const f2 = (v) => num(v).toFixed(2);

// inline styles (react-html-table-to-excel only exports the <table> markup, so classes will NOT carry over)
const B = '1px solid black';
const sVam = { verticalAlign: 'middle', border: B };
const sTop = { verticalAlign: 'top', border: B };
const sTopC = { verticalAlign: 'top', textAlign: 'center', border: B };
const sTot = { verticalAlign: 'middle', border: B, fontWeight: 'bold' };
const sHead = { height: '60px', width: '300px', verticalAlign: 'middle', textAlign: 'center', border: B, fontWeight: 'bold' };
const sHcod = { paddingLeft: '2px', fontSize: '15px', fontWeight: 'bold', textAlign: 'left', verticalAlign: 'middle', border: B };

const HEADERS = [
    'Sr No', 'Elvee Job No', 'CaratLane Order#', 'Barcode', 'Remark', 'HUID No',
    'Caratlane SKU# with Image', 'KT/Col', 'Size/Legnht', 'Order Qty', 'Issue Weight', 'Repair Weight',
    'Repair Weight Loss', 'Repair Weight Added', 'Products Gross Wt', 'Metal Net Wt', 'TITANIUM Wt',
    'Stone Type', 'Stone Shape', 'Dia.Quality', 'Dia/CS Sieve size', 'Per  Dia. Carat wt.', 'Total Dia. Carat wt',
    'Dai.Pcs', 'Total CS Pcs', 'Total CS Cts', 'Other Material (Silicon wt)', 'Meena Weight (Grams)',
    'Cord Weight (Grams)', 'Black Beads Pcs', 'Black Beads Weight (Carat)', 'Black Beads @5Rs',
    'Miracle Plate Qty', 'Miracle Plate Value', 'Dia.Handling Charges', 'Hallmark', 'GS Handling Charges',
    'Cord/Meena/sentblast Charges', 'Labour per Gram/per Pcs', 'Total Labour', 'Total Sale Price',
];

const SaleCaratLaneExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);   // OrganizeDataPrint output
    const [jobs, setJobs] = useState([]);         // one object per excel block
    const [grand, setGrand] = useState(null);     // final total row
    const [sizeSummary, setSizeSummary] = useState([]);
    const [msg, setMsg] = useState("");
    const [loader, setLoader] = useState(true);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === '200') {
                    if (!isObjectEmpty(data?.Data)) {
                        loadData(data?.Data);
                        setLoader(false);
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

    const loadData = (data) => {
        const copydata = cloneDeep(data);
        copydata.BillPrint_Json[0].address = copydata?.BillPrint_Json[0]?.Printlable?.split("\r\n");

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );

        // ---- 1) merge group jobs (child jobs go into the parent's block) ----
        const blocks = [];
        datas?.resultArray?.forEach((e) => {
            if (e?.GroupJob) {
                const found = blocks.find((b) => b.groupKey === e.GroupJob);
                if (found) { found.members.push(e); return; }
                blocks.push({ groupKey: e.GroupJob, members: [e] });
            } else {
                blocks.push({ groupKey: null, members: [e] });
            }
        });

        // ---- 2) build every block ----
        const sizeMap = {};
        let gTot = {
            gross: 0, net: 0, diaWt: 0, diaPcs: 0, csPcs: 0, csCts: 0,
            finPcs: 0, handling: 0, hallmark: 0, labour: 0, sale: 0,
        };

        const built = blocks.map((blk, idx) => {
            const first = blk.members[0];
            const primary = first?.metal?.find((m) => m?.IsPrimaryMetal === 1) || first?.metal?.[0];
            const kt = `${String(first?.MetalPurity ?? '').replace(/\D/g, '')}${primary?.MetalColorCode ?? ''}G`;

            // aggregate stones (shape + quality + color + size)
            const diaMap = [];
            const csMap = [];
            blk.members.forEach((m) => {
                m?.diamonds?.forEach((d) => {
                    const k = `${d.ShapeName}|${d.QualityName}|${d.Colorname}|${d.SizeName}`;
                    const f = diaMap.find((x) => x.k === k);
                    if (f) { f.wt += num(d.Wt); f.pcs += num(d.Pcs); }
                    else diaMap.push({ k, shape: d.ShapeName, q: d.QualityName, c: d.Colorname, size: d.SizeName, wt: num(d.Wt), pcs: num(d.Pcs) });
                    // size-wise summary at the bottom
                    sizeMap[d.SizeName] = (sizeMap[d.SizeName] || 0) + num(d.Wt);
                });
                m?.colorstone?.forEach((d) => {
                    if (d?.MasterManagement_DiamondStoneTypeid !== 2) return; // only real colorstone (no misc)
                    const k = `${d.ShapeName}|${d.QualityName}|${d.Colorname}|${d.SizeName}`;
                    const f = csMap.find((x) => x.k === k);
                    if (f) { f.wt += num(d.Wt); f.pcs += num(d.Pcs); }
                    else csMap.push({ k, shape: d.ShapeName, q: d.QualityName, c: d.Colorname, size: d.SizeName, wt: num(d.Wt), pcs: num(d.Pcs) });
                });
            });

            const stoneRows = [
                ...diaMap.map((s) => ({ ...s, type: 'Dia' })),
                ...csMap.map((s) => ({ ...s, type: 'CS' })),
            ].map((s, i, arr) => {
                const prev = arr[i - 1];
                const same = prev && prev.type === s.type && prev.shape === s.shape && prev.q === s.q && prev.c === s.c;
                return { ...s, hideHead: !!same };
            });

            const len = Math.max(4, stoneRows.length);

            const sum = (fn) => blk.members.reduce((a, m) => a + num(fn(m)), 0);
            const t = {
                gross: sum((m) => m.grosswt),
                net: sum((m) => m.NetWt),
                diaWt: diaMap.reduce((a, s) => a + s.wt, 0),
                diaPcs: diaMap.reduce((a, s) => a + s.pcs, 0),
                csPcs: csMap.reduce((a, s) => a + s.pcs, 0),
                csCts: csMap.reduce((a, s) => a + s.wt, 0),
                finPcs: sum((m) => m?.totals?.finding?.Pcs),
                handling: sum((m) => m.TotalDiamondHandling),
                hallmark: sum((m) => m?.totals?.otherChargesMiscHallStamp),
                labour: sum((m) => num(m.MakingAmount) + num(m?.totals?.diamonds?.SettingAmount) + num(m?.totals?.colorstone?.SettingAmount)),
                sale: sum((m) => m.Total_Unit_Cost),
            };
            Object.keys(gTot).forEach((k) => { gTot[k] += t[k]; });

            return {
                sr: idx + 1,
                jobNo: first.SrJobno,
                po: first.PO ?? '',
                lineid: first.lineid ?? '',
                remark: first.JobRemark ?? '',
                huid: first.HUID ?? '',
                img: first.DesignImage || datas?.header?.DefImage,
                kt,
                size: first.Size ?? '',
                qty: first.Quantity,
                rate: first.MaKingCharge_Unit,
                stoneRows,
                len,
                t,
            };
        });

        setJobs(built);
        setGrand(gTot);
        setSizeSummary(Object.keys(sizeMap).sort().map((k) => ({ size: k, wt: sizeMap[k] })));
        setResult(datas);

         
        setTimeout(() => { document.getElementById('test-table-xls-button')?.click(); }, 500);
    };

    // ---------- render helpers ----------
    const renderJob = (j) => {
        const rows = [];
        for (let i = 0; i < j.len; i++) {
            const s = j.stoneRows[i];
            const isDia = s?.type === 'Dia';
            const isCs = s?.type === 'CS';
            const first = i === 0;

            rows.push(
                <tr key={`${j.sr}-${i}`}>
                    {first && <>
                        <td rowSpan={j.len} style={sVam}>{j.sr}</td>
                        <td rowSpan={j.len} style={sVam}>{j.jobNo}&nbsp;</td>
                        <td rowSpan={j.len} style={sTopC}>
                            {j.po}
                            <div style={{ fontFamily: 'IDAutomationHC39M Free Version' }}>({j.lineid})</div>
                        </td>
                        <td rowSpan={j.len} style={sTop}>{j.lineid}</td>
                        <td rowSpan={j.len} style={sTop}>{j.remark}</td>
                        <td rowSpan={j.len} style={sTop}>{j.huid}&nbsp;</td>
                        <td rowSpan={j.len} colSpan={3} style={sTopC}>
                            <div></div>
                            <div><img width="60" height="60" src={j.img} alt="" /></div>
                        </td>
                    </>}

                    {/* 7..16 : metal block (only first row) */}
                    <td style={sVam}>{first ? j.kt : ''}</td>
                    <td style={sVam}>{first ? j.size : ''}</td>
                    <td style={sVam}>{first ? j.qty : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}>{first ? f3(j.t.gross) : ''}</td>
                    <td style={sVam}>{first ? f3(j.t.net) : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>

                    {/* 17..25 : stone block */}
                    <td style={sVam}>{s && !s.hideHead ? s.type : ''}</td>
                    <td style={sVam}>{s && !s.hideHead ? s.shape : ''}</td>
                    <td style={sVam}>{s && !s.hideHead ? `${s.q}-${s.c}` : ''}</td>
                    <td style={sVam}>{s ? `'${s.size}` : ''}</td>
                    <td style={sVam}>{isDia ? f3(s.pcs ? s.wt / s.pcs : 0) : ''}</td>
                    <td style={sVam}>{isDia ? f3(s.wt) : ''}</td>
                    <td style={sVam}>{isDia ? s.pcs : ''}</td>
                    <td style={sVam}>{isCs ? s.pcs : ''}</td>
                    <td style={sVam}>{isCs ? f3(s.wt) : ''}</td>

                    {/* 26..40 : charges block (only first row) */}
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}></td>
                    <td style={sVam}>{first ? 0 : ''}</td>
                    <td style={sVam}>{first ? f3(0) : ''}</td>
                    <td style={sVam}>{first ? f2(0) : ''}</td>
                    <td style={sVam}>{first ? j.t.finPcs : ''}</td>
                    <td style={sVam}></td>
                    <td style={sVam}>{first ? f2(j.t.handling) : ''}</td>
                    <td style={sVam}>{first ? f2(j.t.hallmark) : ''}</td>
                    <td style={sVam}></td>
                    <td style={sVam}></td>
                    <td style={sVam}>{first ? f2(j.rate) : ''}</td>
                    <td style={sVam}>{first ? f3(j.t.labour) : ''}</td>
                    <td style={sVam}>{first ? f2(j.t.sale) : ''}</td>
                </tr>
            );
        }

        // total row of the block
        rows.push(
            <tr key={`${j.sr}-total`}>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot}>Total</td>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot} colSpan={3}></td>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f3(j.t.gross)}</td>
                <td style={sTot}>{f3(j.t.net)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}></td><td style={sTot}></td><td style={sTot}></td><td style={sTot}></td><td style={sTot}></td>
                <td style={sTot}>{f3(j.t.diaWt)}</td>
                <td style={sTot}>{j.t.diaPcs}</td>
                <td style={sTot}>{j.t.csPcs}</td>
                <td style={sTot}>{f3(j.t.csCts)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}></td>
                <td style={sTot}>0</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f2(0)}</td>
                <td style={sTot}>{j.t.finPcs}</td>
                <td style={sTot}></td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}>{f3(0)}</td>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot}></td>
                <td style={sTot}>{f3(j.t.labour)}</td>
                <td style={sTot}>{f3(j.t.sale)}</td>
            </tr>
        );
        return rows;
    };

    const taxes = result?.allTaxes ?? [];
    const addLess = num(result?.header?.AddLess);
    const discount = num(result?.mainTotal?.total_discountAmt);
    const totalGem = grand?.csCts ?? 0;

    return (
        <>
            {loader ? <Loader /> : <>
                {msg === '' ? <>
                    <div style={{ paddingBottom: '5rem' }}><ReactHTMLTableToExcel
                            id="test-table-xls-button"
                            className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                            table="table-to-xls"
                            filename={`Sale_CaratLane_${result?.header?.InvoiceNo}_${Date.now()}`}
                            sheet="tablexls"
                            buttonText="Download as XLS"
                        />
                        <table id="table-to-xls" style={{ fontFamily: 'Calibri', fontSize: '15px' }}>
                            <tbody>
                                {/* header info */}
                                <tr><td style={sHcod}>Comp :&nbsp;</td><td style={sHcod} colSpan={5}>{result?.header?.companyname}</td></tr>
                                <tr><td style={sHcod}>Inv #. :&nbsp;</td><td style={sHcod} colSpan={5}>{result?.header?.InvoiceNo}</td></tr>
                                <tr><td style={sHcod}>Dated :&nbsp;</td><td style={sHcod} colSpan={5}>{result?.header?.EntryDate}</td></tr>
                                <tr><td style={sHcod}>Party :&nbsp;</td><td style={sHcod} colSpan={5}>{result?.header?.customerfirmname}</td></tr>
                                <tr><td></td></tr>

                                {/* column header */}
                                <tr style={{ border: B, fontWeight: 'bold' }}>
                                    {HEADERS.map((h, i) => (
                                        <td key={i} style={sHead} colSpan={i === 6 ? 3 : 1}>{h}</td>
                                    ))}
                                </tr>

                                {/* job blocks */}
                                {jobs.map((j) => renderJob(j))}

                                <tr><td></td></tr>

                                {/* Final total */}
                                <tr>
                                    <td style={sTot}></td><td style={sTot}></td>
                                    <td style={sTot}>Final Total</td>
                                    <td style={sTot}></td><td style={sTot}></td><td style={sTot}></td>
                                    <td style={sTot} colSpan={3}></td>
                                    <td style={sTot}></td><td style={sTot}></td><td style={sTot}></td>
                                    <td style={sTot}>{f3(0)}</td><td style={sTot}>{f3(0)}</td><td style={sTot}>{f3(0)}</td><td style={sTot}>{f3(0)}</td>
                                    <td style={sTot}>{f3(grand?.gross)}</td>
                                    <td style={sTot}>{f3(grand?.net)}</td>
                                    <td style={sTot}>{f3(0)}</td>
                                    <td style={sTot}></td><td style={sTot}></td><td style={sTot}></td><td style={sTot}></td><td style={sTot}></td>
                                    <td style={sTot}>{f3(grand?.diaWt)}</td>
                                    <td style={sTot}>{grand?.diaPcs}</td>
                                    <td style={sTot}>{grand?.csPcs}</td>
                                    <td style={sTot}>{f3(grand?.csCts)}</td>
                                    <td style={sTot}>{f3(0)}</td><td style={sTot}>{f3(0)}</td><td style={sTot}></td>
                                    <td style={sTot}>0</td><td style={sTot}>{f3(0)}</td><td style={sTot}>{f2(0)}</td>
                                    <td style={sTot}>{grand?.finPcs}</td>
                                    <td style={sTot}></td>
                                    <td style={sTot}>{f3(0)}</td><td style={sTot}>{f3(0)}</td>
                                    <td style={sTot}></td><td style={sTot}></td><td style={sTot}></td>
                                    <td style={sTot}>{f3(grand?.labour)}</td>
                                    <td style={sTot}>{f3(grand?.sale)}</td>
                                </tr>

                                <tr><td></td></tr>
                                <tr><td></td></tr>

                                {/* bottom summary: left = weights, right = amounts */}
                                <tr>
                                    <td></td>
                                    <td colSpan={5} style={{ verticalAlign: 'top' }}>
                                        <table>
                                            <tbody>
                                                <tr>
                                                    <td style={sTot}></td>
                                                    <td style={{ ...sTot, textAlign: 'center' }} colSpan={2}>Total Wt</td>
                                                </tr>
                                                <tr>
                                                    <td style={sTot}>Total Diamond</td>
                                                    <td style={{ ...sTot, textAlign: 'right' }} colSpan={2}>{f3(grand?.diaWt)}</td>
                                                </tr>
                                                {sizeSummary.map((s, i) => (
                                                    <tr key={i}>
                                                        <td style={sTot}>{`'${s.size}`}</td>
                                                        <td style={{ ...sTot, textAlign: 'right' }} colSpan={2}>{f3(s.wt)}</td>
                                                    </tr>
                                                ))}
                                                <tr>
                                                    <td style={sTot}>Total Gemstone</td>
                                                    <td style={{ ...sTot, textAlign: 'right' }} colSpan={2}>{f3(totalGem)}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </td>
                                    <td colSpan={33}></td>
                                    <td colSpan={3} style={{ verticalAlign: 'top' }}>
                                        <table style={{ fontFamily: 'Calibri', fontSize: '15px' }} cellPadding={0} cellSpacing={0}>
                                            <tbody>
                                                {taxes.map((tx, i) => (
                                                    <tr key={i}>
                                                        <td style={sTot}>Add</td>
                                                        <td style={sTot}>{`${tx?.name} ${tx?.per?.replace('%', ' %')}`}</td>
                                                        <td style={sTot}>{tx?.amount}</td>
                                                    </tr>
                                                ))}
                                                <tr>
                                                    <td style={sTot}>Less</td>
                                                    <td style={sTot}>Discount%</td>
                                                    <td style={sTot}>{f3(discount)}</td>
                                                </tr>
                                                <tr>
                                                    <td style={sTot}>{addLess > 0 ? 'Add' : 'Less'}</td>
                                                    <td style={sTot}></td>
                                                    <td style={sTot}>{f3(Math.abs(addLess))}</td>
                                                </tr>
                                                <tr>
                                                    <td style={sTot}></td>
                                                    <td style={sTot}>Final Amount</td>
                                                    <td style={sTot}>{f2(data_finalAmount(result))}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </td>
                                </tr>
                            </tbody>
                        </table>

                        
                    </div>
                </> : <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
                    {msg}
                </p>}
            </>}
        </>
    );
};

// finalAmount comes straight from the api (OrganizeDataPrint keeps it on the result)
// fallback: total sale - discount + taxes + add/less
const data_finalAmount = (result) =>
    result?.finalAmount ??
    (num(result?.mainTotal?.total_unitcost) - num(result?.mainTotal?.total_discountAmt) + num(result?.allTaxesTotal) + num(result?.header?.AddLess));

export default SaleCaratLaneExcel