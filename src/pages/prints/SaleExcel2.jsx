// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&fdate=MjAyOC0wMS0wMQ==&tdate=MjAyOC0wMS0zMQ==&evn=U2FsZXM=&pnm=c2FsZSBleGNlbCAx&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvT3JkZXJTYWxlX0pzb24=&etp=ZXhjZWw=&ctv=NzE=

import React, { useRef, useEffect, useState } from 'react';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { checkMsg, isObjectEmpty, saleTallyApiCall } from '../../GlobalFunctions';

/* ---------------- helpers ---------------- */
const num = (v) => Number(v) || 0;
const fmt = (v, d = 2) => Number(num(v).toFixed(d));

const matName = (m) => String(m?.MaterialName ?? '').trim().toUpperCase();

// keeps first-seen order
const groupBy = (list, keyFn) => {
    const map = new Map();
    list.forEach((item) => {
        const k = keyFn(item);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(item);
    });
    return Array.from(map.values());
};

// single material row -> rate
const rateOf = (m) => {
    const base = m?.IsRateOnPcs === 1 ? num(m?.Pcs) : num(m?.TotalWeight);
    return base ? num(m?.TotalAmount) / base : 0;
};

// merge rows of a group (stone / diamond) into one line
const mergeGroup = (rows) => {
    const pcs = rows.reduce((s, r) => s + num(r.Pcs), 0);
    const wt = rows.reduce((s, r) => s + num(r.TotalWeight), 0);
    const amt = rows.reduce((s, r) => s + num(r.TotalAmount), 0);
    const onPcs = rows[0]?.IsRateOnPcs === 1;
    const base = onPcs ? pcs : wt;
    const shapes = [...new Set(rows.map((r) => r.Shape).filter(Boolean))].join(', ');
    return {
        name: shapes,
        pcs,
        wt,
        amt,
        rate: base ? amt / base : 0,
    };
};

const SaleExcel2 = ({ urls, token, printName, evn, ApiVer, fdate, tdate }) => {
    const [result, setResult] = useState(null);
    const [loader, setLoader] = useState(true);
    const [msg, setMsg] = useState('');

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
                const data = await saleTallyApiCall(urls, token, printName, evn, ApiVer, fdate, tdate);

                if (data?.Status === '200') {
                    const isEmpty = isObjectEmpty(data?.Data);
                    if (!isEmpty) {
                        loadData(data?.Data);
                    } else {
                        loadData({ ...data?.Data, BillPrint_Json: [], BillPrint_Json1: [] });
                    }
                    setLoader(false);
                } else {
                    loadData({ ...data?.Data, BillPrint_Json: [], BillPrint_Json1: [] });
                    setLoader(false);
                    setMsg(checkMsg(data?.Message));
                }
            } catch (error) {
                console.log(error);
            }
        };
        sendData();
    }, []);

    function loadData(data) {
        setResult(data || { BillPrint_Json: [], BillPrint_Json1: [] });
    }

    /* ---------------- styles ---------------- */
    const FntStyl = { fontFamily: 'calibri, sans-serif' };
    const txtCenter = { textAlign: 'center', verticalAlign: 'middle' };
    const brRight = { borderRight: '0.5px solid #000000' };
    const brBotm = { borderBottom: '0.5px solid #000000' };
    const brBotmThick = { borderBottom: '1px solid #000000' };
    const hdSty = { color: 'black' };

    const headers = [
        'PARTICULAR', 'BILLNO', 'ITEMID', 'ITEMNAME', 'TAGNO', 'HSN', 'PCS', 'GRSWT', 'NETWT',
        'TAGTYPE', 'WESTAGE', 'MC', 'RATE', 'AMOUNT',
        'Discount', 'SGST', 'CGST', 'IGST', 'GST', 'TCS', 'TDS', 'Add/ Less', 'TOTAL',
        'STNNAME', 'STNPCS', 'STNWT', 'STNRATE', 'STNAMT',
        'DIANAME', 'DIAPCS', 'DIAWT', 'DIARATE', 'DIAAMT',
        'STNCRT', 'STNGRM', 'DIACRT', 'CSAMT', 'DIAAMT',
        'OTHERAMT', 'CUSTOMER', 'PANNO', 'GSTNO', 'PHONENO',
        'ADDRESS1', 'ADDRESS2', 'ADDRESS3', 'AREA', 'CITY', 'COSTNAME', 'EMPNAME',
    ];

    /* ---------------- build job-wise data ---------------- */
    const materials = result?.BillPrint_Json1 || [];

    const buildJob = (e) => {
        // same invoice + same job row (HID === id)
        const mats = materials.filter(
            (m) => m?.InvoiceNo === e?.InvoiceNo && String(m?.HID) === String(e?.id)
        );

        const metals = mats.filter((m) => matName(m) === 'METAL');
        const stoneRows = mats.filter((m) => matName(m) === 'COLOR STONE');
        const diaRows = mats.filter((m) => matName(m) === 'DIAMOND');

        // stone -> merge Quality wise
        const stones = groupBy(stoneRows, (r) => `${r.Quality}`).map(mergeGroup);
        // diamond -> merge Quality + Color wise
        const dias = groupBy(diaRows, (r) => `${r.Quality}||${r.Color}`).map(mergeGroup);

        const stnCrt = stoneRows.reduce((s, r) => s + num(r.TotalWeight), 0);
        const diaCrt = diaRows.reduce((s, r) => s + num(r.TotalWeight), 0);
        const csAmt = stoneRows.reduce((s, r) => s + num(r.TotalAmount), 0);
        const diaAmtTotal = diaRows.reduce((s, r) => s + num(r.TotalAmount), 0);

        return {
            metals,
            stones,
            dias,
            stnCrt,
            stnGrm: stnCrt / 5,
            diaCrt,
            csAmt,
            diaAmtTotal,
            span: Math.max(metals.length, stones.length, dias.length, 1),
        };
    };

    /* ---------------- render one job (multiple <tr>) ---------------- */
    const renderJob = (e, jobIndex) => {
        const job = buildJob(e);
        const N = job.span;
        const rows = [];

        for (let k = 0; k < N; k++) {
            const isLastSub = k === N - 1;

            const mergedStyle = { ...brRight, ...brBotmThick, ...txtCenter };
            const subStyle = { ...brRight, ...txtCenter, ...(isLastSub ? brBotmThick : {}) };

            // merged cell: only in first sub-row
            const M = (key, value) =>
                k === 0 ? (
                    <td key={key} rowSpan={N} style={mergedStyle}>{value}</td>
                ) : null;

            // normal cell: every sub-row
            const S = (key, value) => (
                <td key={key} style={subStyle}>{value}</td>
            );

            const metal = job.metals[k];
            const stn = job.stones[k];
            const dia = job.dias[k];

            rows.push(
                <tr key={`${jobIndex}-${k}`}>
                    {M('c1', jobIndex + 1)}
                    {M('c2', e?.InvoiceNo)}
                    {M('c3', e?.designno)}
                    {M('c4', e?.mastermanagement_categoryname)}
                    {M('c5', e?.SrJobno)}
                    {M('c6', e?.HSNNo)}
                    {M('c7', e?.Quantity1)}
                    {M('c8', e?.grosswt)}
                    {M('c9', e?.NetWt)}

                    {/* METAL (multiple rows) */}
                    {S('c10', metal ? metal.Quality : '')}
                    {S('c11', metal ? e?.Wastage : '')}
                    {S('c12', e?.TotalMakingAmount)}
                    {S('c13', metal ? fmt(rateOf(metal), 2) : '')}
                    {S('c14', metal ? fmt(metal.TotalAmount, 2) : '')}

                    {M('c15', e?.DiscountAmt)}
                    {M('c16', e?.TotalSGSTAmount)}
                    {M('c17', e?.TotalCGSTAmount)}
                    {M('c18', e?.TotalIGSTAmount)}
                    {M('c19', fmt(num(e?.TotalIGSTAmount) + num(e?.TotalSGSTAmount) + num(e?.TotalCGSTAmount), 2))}
                    {M('c20', e?.TotalTCSAmount)}
                    {M('c21', e?.TotalTDSAmount)}
                    {M('c22', e?.AddLess)}
                    {M('c23', e?.TotalAmount)}

                    {/* COLOR STONE (Quality wise merged) */}
                    {S('c24', stn ? stn.name : '')}
                    {S('c25', stn ? stn.pcs : '')}
                    {S('c26', stn ? fmt(stn.wt, 3) : '')}
                    {S('c27', stn ? fmt(stn.rate, 2) : '')}
                    {S('c28', stn ? fmt(stn.amt, 2) : '')}

                    {/* DIAMOND (Quality + Color wise merged) */}
                    {S('c29', dia ? dia.name : '')}
                    {S('c30', dia ? dia.pcs : '')}
                    {S('c31', dia ? fmt(dia.wt, 3) : '')}
                    {S('c32', dia ? fmt(dia.rate, 2) : '')}
                    {S('c33', dia ? fmt(dia.amt, 2) : '')}

                    {/* Common totals (single cell for the whole job) */}
                    {M('c34', fmt(job.stnCrt, 3))}
                    {M('c35', fmt(job.stnGrm, 3))}
                    {M('c36', fmt(job.diaCrt, 3))}
                    {M('c37', fmt(job.csAmt, 2))}
                    {M('c38', fmt(job.diaAmtTotal, 2))}

                    {M('c39', e?.OtherCharges)}
                    {M('c40', e?.CustName)}
                    {M('c41', e?.CustPanno)}
                    {M('c42', e?.CustGstNo)}
                    {M('c43', e?.mobileno)}
                    {M('c44', e?.addressline1)}
                    {M('c45', e?.addressline2)}
                    {M('c46', e?.addressline3)}
                    {M('c47', e?.Area)}
                    {M('c48', e?.CompanyCity)}
                    {M('c49', e?.CustName)}
                    {M('c50', e?.SalesPersonfirstname + e?.SalesPersonlastname)}
                </tr>
            );
        }
        return rows;
    };

    return (
        <>
            <ReactHTMLTableToExcel
                id="test-table-xls-button"
                className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                table="table-to-xls"
                filename={`SaleExcel2_${Date.now()}`}
                sheet="tablexls"
                buttonText="Download as XLS"
            />
            <table id="table-to-xls">
                <tbody>
                    <tr>
                        {headers.map((h, idx) => (
                            <th
                                key={idx}
                                width={100}
                                style={{ ...hdSty, ...brRight, ...brBotm, ...FntStyl, ...txtCenter }}
                            >
                                {h}
                            </th>
                        ))}
                    </tr>

                    {result?.BillPrint_Json?.map((e, i) => renderJob(e, i))}
                </tbody>
            </table>
        </>
    );
};

export default SaleExcel2;