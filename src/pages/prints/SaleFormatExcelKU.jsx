// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBHcm91cCBrdQ==&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

/* ---------------- headings (same as the excel) ---------------- */
const HEADINGS = [
    "SrNo", "Itemno", "Tag", "DesignNo", "Purity", "Color", "JewellerySize", "Pcs",
    "GrWt", "TotalNetWt", "TotalGoldAmt", "TotalDWt", "TotalDpcs", "TotalDAmt", "D Shape", "D Quality",
    "D Color", "D Pcs", "D WT", "D RATE", "D AMT", "D Shape1", "D Quality1", "D Color1",
    "D Pcs1", "D WT1", "D RATE1", "D AMT1", "D Shape2", "D Shape3", "D Shape4", "D Shape5",
    "D WT2", "D RATE2", "D AMT2", "D Shape6", "D Quality2", "D Color2", "D Pcs2", "D WT3",
    "D RATE3", "D AMT3", "D Shape7", "D Quality3", "D Color3", "D Pcs3", "D WT4", "D RATE4",
    "D AMT4", "D Shape8", "D Quality4", "D Color4", "D Pcs4", "D WT5", "D RATE5", "D AMT5",
    "D Shape9", "D Quality5", "D Color5", "D Pcs5", "D WT6", "D RATE6", "D AMT6", "TotalCWt",
    "TotalCpcs", "TotalCAmt", "C Shape", "C Quality", "C Color", "C Pcs", "C WT", "C RATE",
    "C AMT", "C Shape1", "C Quality1", "C Color1", "C Pcs1", "C WT1", "C RATE1", "C AMT1",
    "C Shape2", "C Quality2", "C Color2", "C Pcs2", "C WT2", "C RATE2", "C AMT2", "C Shape3",
    "C Quality3", "C Color3", "C Pcs3", "C WT3", "C RATE3", "C AMT3", "C Shape4", "C Quality4",
    "C Color4", "C Pcs4", "C WT4", "C RATE4", "C AMT4", "C Shape5", "C Quality5", "C Color5",
    "C Pcs5", "C WT5", "C RATE5", "C AMT5", "C Shape6", "C Quality6", "C Color6", "C Pcs6",
    "C WT6", "C RATE6", "C AMT6", "Mi Shape", "Mi Quality", "Mi Color", "Mi Pcs", "Mi WT",
    "Mi RATE", "Mi AMT", "Mi Shape1", "Mi Quality1", "Mi Color1", "Mi Pcs1", "Mi WT1", "Mi RATE1",
    "Mi AMT1", "Mi Shape2", "Mi Quality2", "Mi Color2", "Mi Pcs2", "Mi WT2", "Mi RATE2", "Mi AMT2",
    "Mi Shape3", "Mi Quality3", "Mi Color3", "Mi Pcs3", "Mi WT3", "Mi RATE3", "Mi AMT3", "Mi Shape4",
    "Mi Quality4", "Mi Color4", "Mi Pcs4", "Mi WT4", "Mi RATE4", "Mi AMT4", "NtWt", "Fine %",
    "FineWt", "GoldAmt", "STONEAMT", "McRate", "McAmt", "Total", "HUIDNO", "CERTIFICATENO",
    "Certification Charge", "HallMark Charges", "Magnet Charges", "Vermal charges", "Dancing Collet", "Other6", "MinaCharges", "Fittingcharges",
    "Other9", "Amaking", "STAMPING Charge1", "casting", "sandblast", "Other14", "Hand Shouldering", "Assembling1",
    "Milgrain", "Soldering1", "Engrave", "Wax", "MFGDesignNo",
];

/* ---------------- small helpers ---------------- */
const num = (v) => Number(v) || 0;
const f3 = (v) => num(v).toFixed(3);
const sum = (list, fn) => (list || []).reduce((s, x) => s + num(fn(x)), 0);

const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
    const d = new Date();
    return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// <Blank count={3} /> => <td></td><td></td><td></td>
const Blank = ({ count }) => Array.from({ length: count }).map((_, i) => <td key={i}></td>);

// stone lists of a job
const csOf = (e) => (e?.colorstone || []).filter((c) => c.MasterManagement_DiamondStoneTypeid === 2);
const miscOf = (e) => (e?.misc || []).filter((m) => m.IsHSCOE === 0);

// stones of a job that belong to a slot (same shape + quality + colour)
const pick = (list, slot) =>
    slot
        ? (list || []).filter(
            (s) => s.ShapeName === slot.shape && s.QualityName === slot.quality && s.Colorname === slot.color
        )
        : [];
const slotSum = (list, slot, key) => sum(pick(list, slot), (s) => s[key]);

// first "count" different (shape, quality, colour) of all jobs = slots of the excel columns
const makeSlots = (list, count) => {
    const out = [];
    list.forEach((s) => {
        if (!out.find((x) => x.shape === s.ShapeName && x.quality === s.QualityName && x.color === s.Colorname)) {
            out.push({ shape: s.ShapeName, quality: s.QualityName, color: s.Colorname });
        }
    });
    out.sort(
        (a, b) =>
            (a.shape || '').localeCompare(b.shape || '') ||
            (a.quality || '').localeCompare(b.quality || '') ||
            (a.color || '').localeCompare(b.color || '')
    );
    return Array.from({ length: count }).map((_, i) => out[i] || null); // empty slot = null
};

/* ---------------- component ---------------- */
const SaleFormatExcelKU = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [rows, setRows] = useState([]);        // jobs (same order as resultArray)
    const [diaSlots, setDiaSlots] = useState([]);  // 7 diamond slots
    const [csSlots, setCsSlots] = useState([]);    // 7 colour stone slots
    const [miSlots, setMiSlots] = useState([]);    // 5 misc slots
    const [msg, setMsg] = useState('');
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
                        setMsg('Data Not Found');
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
        copydata.BillPrint_Json[0].address = copydata?.BillPrint_Json[0]?.Printlable?.split('\r\n');

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );
        const list = datas?.resultArray ?? [];

        setResult(datas);
        setRows(list);
        setDiaSlots(makeSlots(list.flatMap((e) => e.diamonds || []), 7));
        setCsSlots(makeSlots(list.flatMap((e) => csOf(e)), 7));
        setMiSlots(makeSlots(list.flatMap((e) => miscOf(e)), 5));
    };

    // download automatically once the table is drawn
    useEffect(() => {
        if (!loader && msg === '' && rows.length > 0) {
            const timer = setTimeout(() => {
                const button = document.getElementById('test-table-xls-button');
                if (button) button.click();
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [loader, msg, rows]);

    const invNo = result?.header?.InvoiceNo ?? invoiceNo ?? '';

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
                        sheet={`${invNo}`}
                        buttonText="Download as XLS"
                    />

                    <div style={{ overflow: 'auto' }}>
                        <table id="table-to-xls">
                            <thead>
                                <tr>
                                    <th>SrNo</th>
                                    <th>Itemno</th>
                                    <th>Tag</th>
                                    <th>DesignNo</th>
                                    <th>Purity</th>
                                    <th>Color</th>
                                    <th>JewellerySize</th>
                                    <th>Pcs</th>
                                    <th>GrWt</th>
                                    <th>TotalNetWt</th>
                                    <th>TotalGoldAmt</th>
                                    <th>TotalDWt</th>
                                    <th>TotalDpcs</th>
                                    <th>TotalDAmt</th>
                                    <th>D Shape</th>
                                    <th>D Quality</th>
                                    <th>D Color</th>
                                    <th>D Pcs</th>
                                    <th>D WT</th>
                                    <th>D RATE</th>
                                    <th>D AMT</th>
                                    <th>D Shape1</th>
                                    <th>D Quality1</th>
                                    <th>D Color1</th>
                                    <th>D Pcs1</th>
                                    <th>D WT1</th>
                                    <th>D RATE1</th>
                                    <th>D AMT1</th>
                                    <th>D Shape2</th>
                                    <th>D Shape3</th>
                                    <th>D Shape4</th>
                                    <th>D Shape5</th>
                                    <th>D WT2</th>
                                    <th>D RATE2</th>
                                    <th>D AMT2</th>
                                    <th>D Shape6</th>
                                    <th>D Quality2</th>
                                    <th>D Color2</th>
                                    <th>D Pcs2</th>
                                    <th>D WT3</th>
                                    <th>D RATE3</th>
                                    <th>D AMT3</th>
                                    <th>D Shape7</th>
                                    <th>D Quality3</th>
                                    <th>D Color3</th>
                                    <th>D Pcs3</th>
                                    <th>D WT4</th>
                                    <th>D RATE4</th>
                                    <th>D AMT4</th>
                                    <th>D Shape8</th>
                                    <th>D Quality4</th>
                                    <th>D Color4</th>
                                    <th>D Pcs4</th>
                                    <th>D WT5</th>
                                    <th>D RATE5</th>
                                    <th>D AMT5</th>
                                    <th>D Shape9</th>
                                    <th>D Quality5</th>
                                    <th>D Color5</th>
                                    <th>D Pcs5</th>
                                    <th>D WT6</th>
                                    <th>D RATE6</th>
                                    <th>D AMT6</th>
                                    <th>TotalCWt</th>
                                    <th>TotalCpcs</th>
                                    <th>TotalCAmt</th>
                                    <th>C Shape</th>
                                    <th>C Quality</th>
                                    <th>C Color</th>
                                    <th>C Pcs</th>
                                    <th>C WT</th>
                                    <th>C RATE</th>
                                    <th>C AMT</th>
                                    <th>C Shape1</th>
                                    <th>C Quality1</th>
                                    <th>C Color1</th>
                                    <th>C Pcs1</th>
                                    <th>C WT1</th>
                                    <th>C RATE1</th>
                                    <th>C AMT1</th>
                                    <th>C Shape2</th>
                                    <th>C Quality2</th>
                                    <th>C Color2</th>
                                    <th>C Pcs2</th>
                                    <th>C WT2</th>
                                    <th>C RATE2</th>
                                    <th>C AMT2</th>
                                    <th>C Shape3</th>
                                    <th>C Quality3</th>
                                    <th>C Color3</th>
                                    <th>C Pcs3</th>
                                    <th>C WT3</th>
                                    <th>C RATE3</th>
                                    <th>C AMT3</th>
                                    <th>C Shape4</th>
                                    <th>C Quality4</th>
                                    <th>C Color4</th>
                                    <th>C Pcs4</th>
                                    <th>C WT4</th>
                                    <th>C RATE4</th>
                                    <th>C AMT4</th>
                                    <th>C Shape5</th>
                                    <th>C Quality5</th>
                                    <th>C Color5</th>
                                    <th>C Pcs5</th>
                                    <th>C WT5</th>
                                    <th>C RATE5</th>
                                    <th>C AMT5</th>
                                    <th>C Shape6</th>
                                    <th>C Quality6</th>
                                    <th>C Color6</th>
                                    <th>C Pcs6</th>
                                    <th>C WT6</th>
                                    <th>C RATE6</th>
                                    <th>C AMT6</th>
                                    <th>Mi Shape</th>
                                    <th>Mi Quality</th>
                                    <th>Mi Color</th>
                                    <th>Mi Pcs</th>
                                    <th>Mi WT</th>
                                    <th>Mi RATE</th>
                                    <th>Mi AMT</th>
                                    <th>Mi Shape1</th>
                                    <th>Mi Quality1</th>
                                    <th>Mi Color1</th>
                                    <th>Mi Pcs1</th>
                                    <th>Mi WT1</th>
                                    <th>Mi RATE1</th>
                                    <th>Mi AMT1</th>
                                    <th>Mi Shape2</th>
                                    <th>Mi Quality2</th>
                                    <th>Mi Color2</th>
                                    <th>Mi Pcs2</th>
                                    <th>Mi WT2</th>
                                    <th>Mi RATE2</th>
                                    <th>Mi AMT2</th>
                                    <th>Mi Shape3</th>
                                    <th>Mi Quality3</th>
                                    <th>Mi Color3</th>
                                    <th>Mi Pcs3</th>
                                    <th>Mi WT3</th>
                                    <th>Mi RATE3</th>
                                    <th>Mi AMT3</th>
                                    <th>Mi Shape4</th>
                                    <th>Mi Quality4</th>
                                    <th>Mi Color4</th>
                                    <th>Mi Pcs4</th>
                                    <th>Mi WT4</th>
                                    <th>Mi RATE4</th>
                                    <th>Mi AMT4</th>
                                    <th>NtWt</th>
                                    <th>Fine %</th>
                                    <th>FineWt</th>
                                    <th>GoldAmt</th>
                                    <th>STONEAMT</th>
                                    <th>McRate</th>
                                    <th>McAmt</th>
                                    <th>Total</th>
                                    <th>HUIDNO</th>
                                    <th>CERTIFICATENO</th>
                                    <th>Certification Charge</th>
                                    <th>HallMark Charges</th>
                                    <th>Magnet Charges</th>
                                    <th>Vermal charges</th>
                                    <th>Dancing Collet</th>
                                    <th>Other6</th>
                                    <th>MinaCharges</th>
                                    <th>Fittingcharges</th>
                                    <th>Other9</th>
                                    <th>Amaking</th>
                                    <th>STAMPING Charge1</th>
                                    <th>casting</th>
                                    <th>sandblast</th>
                                    <th>Other14</th>
                                    <th>Hand Shouldering</th>
                                    <th>Assembling1</th>
                                    <th>Milgrain</th>
                                    <th>Soldering1</th>
                                    <th>Engrave</th>
                                    <th>Wax</th>
                                    <th>MFGDesignNo</th>
                                </tr>
                            </thead>

                            <tbody>
                                {/* ================= one row per job ================= */}
                                {rows.map((e, index) => (
                                    <tr key={index}>
                                        <td>{index + 1}</td>
                                        <td>{e.Categoryname}</td>
                                        <td>{`'${e.SrJobno}`}</td>
                                        <td>{e.designno}</td>
                                        <td>{e.MetalPurity}</td>
                                        <td>{e.MetalColor}</td>
                                        <td>{e.Size}</td>
                                        <td>{e.Quantity}</td>
                                        <td>{f3(e.grosswt)}</td>
                                        <td>{f3(e.NetWt)}</td>
                                        <td>{f3(e.MetalAmount)}</td>

                                        {/* diamond total */}
                                        <td>{f3(sum(e.diamonds, (s) => s.Wt))}</td>
                                        <td>{sum(e.diamonds, (s) => s.Pcs)}</td>
                                        <td>{f3(sum(e.diamonds, (s) => s.Amount))}</td>

                                        {/* 7 diamond slots : shape, quality, colour, pcs, wt, rate, amt */}
                                        {diaSlots.map((slot, i) => (
                                            <React.Fragment key={i}>
                                                <td>{pick(e.diamonds, slot).length ? slot.shape : ''}</td>
                                                <td>{pick(e.diamonds, slot).length ? slot.quality : ''}</td>
                                                <td>{pick(e.diamonds, slot).length ? slot.color : ''}</td>
                                                <td>{pick(e.diamonds, slot).length ? slotSum(e.diamonds, slot, 'Pcs') : ''}</td>
                                                <td>{pick(e.diamonds, slot).length ? f3(slotSum(e.diamonds, slot, 'Wt')) : ''}</td>
                                                <td>
                                                    {pick(e.diamonds, slot).length
                                                        ? f3(slotSum(e.diamonds, slot, 'Wt') ? slotSum(e.diamonds, slot, 'Amount') / slotSum(e.diamonds, slot, 'Wt') : 0)
                                                        : ''}
                                                </td>
                                                <td>{pick(e.diamonds, slot).length ? f3(slotSum(e.diamonds, slot, 'Amount')) : ''}</td>
                                            </React.Fragment>
                                        ))}

                                        {/* colour stone total */}
                                        <td>{f3(sum(csOf(e), (s) => s.Wt))}</td>
                                        <td>{sum(csOf(e), (s) => s.Pcs)}</td>
                                        <td>{f3(sum(csOf(e), (s) => s.Amount))}</td>

                                        {/* 7 colour stone slots */}
                                        {csSlots.map((slot, i) => (
                                            <React.Fragment key={i}>
                                                <td>{pick(csOf(e), slot).length ? slot.shape : ''}</td>
                                                <td>{pick(csOf(e), slot).length ? slot.quality : ''}</td>
                                                <td>{pick(csOf(e), slot).length ? slot.color : ''}</td>
                                                <td>{pick(csOf(e), slot).length ? slotSum(csOf(e), slot, 'Pcs') : ''}</td>
                                                <td>{pick(csOf(e), slot).length ? f3(slotSum(csOf(e), slot, 'Wt')) : ''}</td>
                                                <td>
                                                    {pick(csOf(e), slot).length
                                                        ? f3(slotSum(csOf(e), slot, 'Wt') ? slotSum(csOf(e), slot, 'Amount') / slotSum(csOf(e), slot, 'Wt') : 0)
                                                        : ''}
                                                </td>
                                                <td>{pick(csOf(e), slot).length ? f3(slotSum(csOf(e), slot, 'Amount')) : ''}</td>
                                            </React.Fragment>
                                        ))}

                                        {/* 5 misc slots */}
                                        {miSlots.map((slot, i) => (
                                            <React.Fragment key={i}>
                                                <td>{pick(miscOf(e), slot).length ? slot.shape : ''}</td>
                                                <td>{pick(miscOf(e), slot).length ? slot.quality : ''}</td>
                                                <td>{pick(miscOf(e), slot).length ? slot.color : ''}</td>
                                                <td>{pick(miscOf(e), slot).length ? slotSum(miscOf(e), slot, 'Pcs') : ''}</td>
                                                <td>{pick(miscOf(e), slot).length ? f3(slotSum(miscOf(e), slot, 'Wt')) : ''}</td>
                                                <td>
                                                    {pick(miscOf(e), slot).length
                                                        ? f3(slotSum(miscOf(e), slot, 'Wt') ? slotSum(miscOf(e), slot, 'Amount') / slotSum(miscOf(e), slot, 'Wt') : 0)
                                                        : ''}
                                                </td>
                                                <td>{pick(miscOf(e), slot).length ? f3(slotSum(miscOf(e), slot, 'Amount')) : ''}</td>
                                            </React.Fragment>
                                        ))}

                                        {/* metal / amounts */}
                                        <td>{f3(e.totals?.metal?.IsPrimaryMetal)}</td>
                                        <td>{f3(e.Tunch)}</td>
                                        <td>{f3(e.PureNetWt)}</td>
                                        <td>{f3(e.MetalAmount)}</td>
                                        <td>{f3(num(e.DiamondAmount) + num(e.CsAmount))}</td>
                                        <td>{f3(e.MaKingCharge_Unit)}</td>
                                        <td>{f3(e.MakingAmount)}</td>
                                        <td>{f3(e.TotalAmount)}</td>

                                        {/* HUIDNO, CERTIFICATENO, 20 empty charge columns, MFGDesignNo */}
                                        <td>{e.HUID}</td>
                                        <td>{e.CertificateNo}</td>
                                        <Blank count={20} />
                                        <td>{e.MFG_DesignNo}</td>
                                    </tr>
                                ))}

                                {/* ================= total row ================= */}
                                <tr>
                                    <td></td>
                                    <td>Total</td>
                                    <Blank count={5} />
                                    <td>{sum(rows, (e) => e.Quantity)}</td>
                                    <td>{f3(sum(rows, (e) => e.grosswt))}</td>
                                    <td>{f3(sum(rows, (e) => e.NetWt))}</td>
                                    <td>{f3(sum(rows, (e) => e.MetalAmount))}</td>
                                    <td>{f3(sum(rows, (e) => sum(e.diamonds, (s) => s.Wt)))}</td>
                                    <td>{sum(rows, (e) => sum(e.diamonds, (s) => s.Pcs))}</td>
                                    <td>{f3(sum(rows, (e) => sum(e.diamonds, (s) => s.Amount)))}</td>

                                    {diaSlots.map((slot, i) => (
                                        <React.Fragment key={i}>
                                            <Blank count={3} />
                                            <td>{sum(rows, (e) => slotSum(e.diamonds, slot, 'Pcs'))}</td>
                                            <td>{f3(sum(rows, (e) => slotSum(e.diamonds, slot, 'Wt')))}</td>
                                            <td></td>
                                            <td>{f3(sum(rows, (e) => slotSum(e.diamonds, slot, 'Amount')))}</td>
                                        </React.Fragment>
                                    ))}

                                    <td>{f3(sum(rows, (e) => sum(csOf(e), (s) => s.Wt)))}</td>
                                    <td>{sum(rows, (e) => sum(csOf(e), (s) => s.Pcs))}</td>
                                    <td>{f3(sum(rows, (e) => sum(csOf(e), (s) => s.Amount)))}</td>

                                    {csSlots.map((slot, i) => (
                                        <React.Fragment key={i}>
                                            <Blank count={3} />
                                            <td>{sum(rows, (e) => slotSum(csOf(e), slot, 'Pcs'))}</td>
                                            <td>{f3(sum(rows, (e) => slotSum(csOf(e), slot, 'Wt')))}</td>
                                            <td></td>
                                            <td>{f3(sum(rows, (e) => slotSum(csOf(e), slot, 'Amount')))}</td>
                                        </React.Fragment>
                                    ))}

                                    {miSlots.map((slot, i) => (
                                        <React.Fragment key={i}>
                                            <Blank count={3} />
                                            <td>{sum(rows, (e) => slotSum(miscOf(e), slot, 'Pcs'))}</td>
                                            <td>{f3(sum(rows, (e) => slotSum(miscOf(e), slot, 'Wt')))}</td>
                                            <td></td>
                                            <td>{f3(sum(rows, (e) => slotSum(miscOf(e), slot, 'Amount')))}</td>
                                        </React.Fragment>
                                    ))}

                                    <td>{f3(sum(rows, (e) => e.totals?.metal?.IsPrimaryMetal))}</td>
                                    <td></td>
                                    <td>{f3(sum(rows, (e) => e.PureNetWt))}</td>
                                    <td>{f3(sum(rows, (e) => e.MetalAmount))}</td>
                                    <td>{f3(sum(rows, (e) => num(e.DiamondAmount) + num(e.CsAmount)))}</td>
                                    <td>{f3(sum(rows, (e) => e.MaKingCharge_Unit))}</td>
                                    <td>{f3(sum(rows, (e) => e.MakingAmount))}</td>
                                    <td>{f3(sum(rows, (e) => e.TotalAmount))}</td>
                                    <Blank count={22 + 1} />
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
            )}
        </>
    );
};

export default SaleFormatExcelKU;
