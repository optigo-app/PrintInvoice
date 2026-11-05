// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c2FsZSBHcm91cCBq&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep, get } from 'lodash';

const MAX_DIA_SLOT = 7;
const MAX_CLR_SLOT = 7;
const MAX_MISC_SLOT = 5;

// unique key of a stone (shape + quality + color)
const stoneKey = (a) => `${a?.ShapeName}|${a?.QualityName}|${a?.Colorname}`;

// round diamonds are excluded from the detail columns (still counted in totals)
const isRoundShape = (a) => ["rnd", "round"].includes(String(a?.ShapeName ?? "").toLowerCase());

// job is a child of a group job (its details are shown on the group job row)
const isGroupChild = (e) => !!e?.GroupJob && e?.GroupJob !== e?.SrJobno;

// sorted unique keys, limited to the number of available column groups
const makeKeys = (lists, max) =>
    [...new Set(lists.flat().map(stoneKey))]
        .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
        .slice(0, max);

// merge all stones of a list having the same key into one slot
const getSlot = (list, key) => {
    if (!key) return null;
    const matched = (list ?? []).filter((a) => stoneKey(a) === key);
    if (!matched.length) return null;
    const pcs = matched.reduce((s, a) => s + (Number(a?.Pcs) || 0), 0);
    const wt = matched.reduce((s, a) => s + (Number(a?.Wt) || 0), 0);
    const amt = matched.reduce((s, a) => s + (Number(a?.Amount) || 0), 0);
    const base = matched[0]?.isRateOnPcs === 1 ? pcs : wt;
    return {
        ShapeName: matched[0]?.ShapeName,
        QualityName: matched[0]?.QualityName,
        Colorname: matched[0]?.Colorname,
        Pcs: pcs,
        Wt: wt,
        Amount: amt,
        Rate: base === 0 ? 0 : amt / base,
    };
};

// total of one slot field across all rows
const sumSlot = (rows, listName, key, field) =>
    (rows ?? []).reduce((s, r) => s + (Number(getSlot(r?.[listName], key)?.[field]) || 0), 0);

// total of a (nested) field of the job across all rows
const totalOf = (rows, path) =>
    (rows ?? []).reduce((s, r) => s + (Number(get(r?.values, path)) || 0), 0);

// timestamp for file name  (ddmmyyyyhhmmss)
const getStamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}${p(d.getMonth() + 1)}${d.getFullYear()}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

const SaleFormatExcelJ = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [result2, setResult2] = useState([]);
    const [diaKeys, setDiaKeys] = useState([]);
    const [clrKeys, setClrKeys] = useState([]);
    const [miscKeys, setMiscKeys] = useState([]);
    const [msg, setMsg] = useState("");
    const [loader, setLoader] = useState(true);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === '200') {
                    let isEmpty = isObjectEmpty(data?.Data);
                    if (!isEmpty) {
                        loadData(data?.Data);
                        setLoader(false);
                    } else {
                        setLoader(false);
                        setMsg("Data Not Found");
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
        }
        sendData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadData = (data) => {
        const copydata = cloneDeep(data);

        let address = copydata?.BillPrint_Json[0]?.Printlable?.split("\r\n");
        copydata.BillPrint_Json[0].address = address;

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );

        const ownLists = (e) => ({
            dia: (e?.diamonds ?? []).filter((a) => !isRoundShape(a)),
            clr: (e?.colorstone ?? []).filter((a) => a?.MasterManagement_DiamondStoneTypeid === 2),
            misc: (e?.misc ?? []).filter((a) => a?.IsHSCOE === 0),
        });

        const rows = (datas?.resultArray ?? []).map((e) => {
            let lists = { dia: [], clr: [], misc: [] };
            // child jobs of a group job show nothing, group job row shows its own + children details
            if (!isGroupChild(e)) {
                lists = ownLists(e);
                if (e?.GroupJob) {
                    (datas?.resultArray ?? [])
                        .filter((c) => isGroupChild(c) && c?.GroupJob === e?.SrJobno)
                        .forEach((c) => {
                            const cl = ownLists(c);
                            lists.dia = [...lists.dia, ...cl.dia];
                            lists.clr = [...lists.clr, ...cl.clr];
                            lists.misc = [...lists.misc, ...cl.misc];
                        });
                }
            }
            return { values: e, dia: lists.dia, clr: lists.clr, misc: lists.misc };
        });

        setDiaKeys(makeKeys(rows.map((r) => r.dia), MAX_DIA_SLOT));
        setClrKeys(makeKeys(rows.map((r) => r.clr), MAX_CLR_SLOT));
        setMiscKeys(makeKeys(rows.map((r) => r.misc), MAX_MISC_SLOT));
        setResult2(rows);
        setResult(datas);

        // for download excel direct
        setTimeout(() => {
            const button = document.getElementById('test-table-xls-button');
            button.click();
        }, 500);

        //loadData end
    }

    return (
        <>
            {
                loader ? <Loader /> : <>
                    {
                        msg === '' ? <>
                            <div style={{ paddingBottom: '5rem' }}>
                                <ReactHTMLTableToExcel
                                    id="test-table-xls-button"
                                    className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                                    table="table-to-xls"
                                    filename={`${result?.header?.InvoiceNo}_${getStamp()}`}
                                    sheet={`${result?.header?.InvoiceNo}`}
                                    buttonText="Download as XLS"
                                />
                                <div style={{ overflowX: 'auto' }}>
                                    <table id='table-to-xls'>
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
                                            {
                                                result2?.map((r, i) => (
                                                    <tr key={i}>
                                                        <td>{i + 1}</td>
                                                        <td>{r?.values?.Categoryname}</td>
                                                        <td>{"'"+r?.values?.SrJobno}</td>
                                                        <td>{r?.values?.designno}</td>
                                                        <td>{r?.values?.MetalPurity}</td>
                                                        <td>{r?.values?.MetalColor}</td>
                                                        <td>{r?.values?.Size}</td>
                                                        <td>{r?.values?.Quantity}</td>
                                                        <td>{r?.values?.grosswt?.toFixed(3)}</td>
                                                        <td>{r?.values?.NetWt?.toFixed(3)}</td>
                                                        <td>{r?.values?.MetalAmount?.toFixed(3)}</td>
                                                        <td>{r?.values?.totals?.diamonds?.Wt?.toFixed(3)}</td>
                                                        <td>{r?.values?.totals?.diamonds?.Pcs}</td>
                                                        <td>{r?.values?.totals?.diamonds?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[0])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[1])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[2])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[3])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[4])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[5])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.ShapeName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.QualityName}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.Colorname}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.Pcs}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.dia, diaKeys[6])?.Amount?.toFixed(3)}</td>
                                                        <td>{r?.values?.totals?.colorstone?.Wt?.toFixed(3)}</td>
                                                        <td>{r?.values?.totals?.colorstone?.Pcs}</td>
                                                        <td>{r?.values?.totals?.colorstone?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[0])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[1])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[2])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[3])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[4])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[5])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.ShapeName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.QualityName}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.Colorname}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.Pcs}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.clr, clrKeys[6])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.ShapeName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.QualityName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.Colorname}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.Pcs}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[0])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.ShapeName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.QualityName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.Colorname}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.Pcs}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[1])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.ShapeName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.QualityName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.Colorname}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.Pcs}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[2])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.ShapeName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.QualityName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.Colorname}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.Pcs}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[3])?.Amount?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.ShapeName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.QualityName}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.Colorname}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.Pcs}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.Wt?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.Rate?.toFixed(3)}</td>
                                                        <td>{getSlot(r?.misc, miscKeys[4])?.Amount?.toFixed(3)}</td>
                                                        <td>{r?.values?.totals?.primaryMetalWt?.toFixed(3)}</td>
                                                        <td>{r?.values?.Tunch?.toFixed(3)}</td>
                                                        <td>{r?.values?.PureNetWt?.toFixed(3)}</td>
                                                        <td>{r?.values?.totals?.metal?.IsPrimaryMetal_Amount?.toFixed(3)}</td>
                                                        <td>{((r?.values?.totals?.diamonds?.Amount || 0) + (r?.values?.totals?.colorstone?.Amount || 0) + (r?.values?.totals?.misc?.onlyIsHSCODE0_Amount || 0))?.toFixed(3)}</td>
                                                        <td>{r?.values?.MaKingCharge_Unit?.toFixed(3)}</td>
                                                        <td>{r?.values?.MakingAmount?.toFixed(3)}</td>
                                                        <td>{r?.values?.TotalAmount?.toFixed(3)}</td>
                                                        <td>{r?.values?.HUID}</td>
                                                        <td>{r?.values?.CertificateNo}</td>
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
                                                        <td>{r?.values?.MFG_DesignNo}</td>
                                                    </tr>
                                                ))
                                            }
                                            <tr>
                                                <td></td>
                                                <td>Total</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{totalOf(result2, "Quantity")}</td>
                                                <td>{totalOf(result2, "grosswt").toFixed(3)}</td>
                                                <td>{totalOf(result2, "NetWt").toFixed(3)}</td>
                                                <td>{totalOf(result2, "MetalAmount").toFixed(3)}</td>
                                                <td>{totalOf(result2, "totals.diamonds.Wt").toFixed(3)}</td>
                                                <td>{totalOf(result2, "totals.diamonds.Pcs")}</td>
                                                <td>{totalOf(result2, "totals.diamonds.Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[0], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[0], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[0], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[1], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[1], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[1], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[2], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[2], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[2], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[3], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[3], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[3], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[4], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[4], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[4], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[5], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[5], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[5], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[6], "Pcs")}</td>
                                                <td>{sumSlot(result2, "dia", diaKeys[6], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "dia", diaKeys[6], "Amount").toFixed(3)}</td>
                                                <td>{totalOf(result2, "totals.colorstone.Wt").toFixed(3)}</td>
                                                <td>{totalOf(result2, "totals.colorstone.Pcs")}</td>
                                                <td>{totalOf(result2, "totals.colorstone.Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[0], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[0], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[0], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[1], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[1], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[1], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[2], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[2], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[2], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[3], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[3], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[3], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[4], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[4], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[4], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[5], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[5], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[5], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[6], "Pcs")}</td>
                                                <td>{sumSlot(result2, "clr", clrKeys[6], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "clr", clrKeys[6], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "misc", miscKeys[0], "Pcs")}</td>
                                                <td>{sumSlot(result2, "misc", miscKeys[0], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "misc", miscKeys[0], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "misc", miscKeys[1], "Pcs")}</td>
                                                <td>{sumSlot(result2, "misc", miscKeys[1], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "misc", miscKeys[1], "Amount").toFixed(3)}</td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{sumSlot(result2, "misc", miscKeys[2], "Pcs")}</td>
                                                <td>{sumSlot(result2, "misc", miscKeys[2], "Wt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{sumSlot(result2, "misc", miscKeys[2], "Amount").toFixed(3)}</td>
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
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td>{totalOf(result2, "totals.primaryMetalWt").toFixed(3)}</td>
                                                <td></td>
                                                <td>{totalOf(result2, "PureNetWt").toFixed(3)}</td>
                                                <td>{totalOf(result2, "totals.metal.IsPrimaryMetal_Amount").toFixed(3)}</td>
                                                <td>{(totalOf(result2, "totals.diamonds.Amount") + totalOf(result2, "totals.colorstone.Amount") + totalOf(result2, "totals.misc.onlyIsHSCODE0_Amount")).toFixed(3)}</td>
                                                <td>{totalOf(result2, "MaKingCharge_Unit").toFixed(3)}</td>
                                                <td>{totalOf(result2, "MakingAmount").toFixed(3)}</td>
                                                <td>{totalOf(result2, "TotalAmount").toFixed(3)}</td>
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
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </> : <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
                            {msg}
                        </p>
                    }
                </>
            }
        </>
    )
}

export default SaleFormatExcelJ
