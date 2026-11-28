import React from 'react'
import { useEffect } from 'react';
import { useState } from 'react';
import {
    apiCall, checkMsg, formatAmount, handleImageError, isObjectEmpty, mergeMetals,
    mergeFindings, mergeFindingsIntoPrimaryMetal
} from '../../GlobalFunctions';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import Loader from '../../components/Loader';
import "../../assets/css/prints/packinglists.css";
import Button from './../../GlobalFunctions/Button';
import { OrganizeInvoicePrintData } from '../../GlobalFunctions/OrganizeInvoicePrintData';
import { cloneDeep } from 'lodash';
import { MetalShapeNameWiseArr } from '../../GlobalFunctions/MetalShapeNameWiseArr';
import ReactHTMLTableToExcel from "react-html-table-to-excel";

// ---- Excel helpers (module level) ----
const NB = "\u00A0";

const Stack = ({ lines, field }) =>
    lines.length === 0
        ? NB
        : lines.map((l, k) => (
            <div key={k}>
                {l[field] === undefined || l[field] === null || l[field] === "" || l[field] === false ? NB : l[field]}
            </div>
        ));

const PackingListS = ({ token, invoiceNo, printName, urls, evn, ApiVer }) => {

    const [result, setResult] = useState(null);
    const [msg, setMsg] = useState("");
    const [loader, setLoader] = useState(true);
    const [diamondArr, setDiamondArr] = useState([]);
    const [isImageWorking, setIsImageWorking] = useState(true);
    const [generalLedgerData, setGeneralLedgerData] = useState(null);
    const [imgFlag, setImgFlag] = useState(true);
    const [unitFlag, setUnitFlag] = useState(true);
    const [diaFlag, setDiaFlag] = useState(true);
    const [headFlag, setHeadFlag] = useState(true);
    const [tunchFlag, setTunchFlag] = useState(true);
    const [json2Data, setJson2Data] = useState([]);
    const [MetShpWise, setMetShpWise] = useState([]);
    const [notGoldMetalTotal, setNotGoldMetalTotal] = useState(0);
    const [notGoldMetalWtTotal, setNotGoldMetalWtTotal] = useState(0);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === "200") {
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
                    //   setMsg(data?.Message);
                    const err = checkMsg(data?.Message);
                    console.log(data?.Message);
                    setMsg(err);
                }

                // api for BillOpeningClosingBalance_Json

                const firstApiUrl = urls;
                const newUrl = firstApiUrl.replace('SaleBill_Json', 'BillOpeningClosingBalance_Json');
                // console.log("newUrl", newUrl);

                const data2 = await apiCall(
                    token,
                    invoiceNo,
                    printName,
                    newUrl,
                    evn,
                    ApiVer
                );

                if (data2?.Status === "200") {
                    const arr = data2?.Data?.BillOpeningClosingBalance_Json;
                    if (arr?.length > 0) {
                        setGeneralLedgerData(arr[0]);
                    } else {
                        console.log("Data Not Found for second API");
                    }
                } else {
                    const err2 = checkMsg(data2?.Message);
                    console.log(err2);
                }

            } catch (error) {
                console.error(error);
            }
        };
        sendData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadData = (data) => {

        let address = data?.BillPrint_Json[0]?.Printlable?.split("\r\n");
        data.BillPrint_Json[0].address = address;
        setJson2Data(data?.BillPrint_Json2);
        const datas = OrganizeInvoicePrintData(
            data?.BillPrint_Json[0],
            data?.BillPrint_Json1,
            data?.BillPrint_Json2
        );

        let met_shp_arr = MetalShapeNameWiseArr(datas?.json2);

        setMetShpWise(met_shp_arr);
        let tot_met = 0;
        let tot_met_wt = 0;


        met_shp_arr?.forEach((e, i) => {
            tot_met += e?.Amount;
            tot_met_wt += e?.metalfinewt;
        })
        setNotGoldMetalTotal(tot_met);
        setNotGoldMetalWtTotal(tot_met_wt);

        let finalArr = [];

        datas?.resultArray?.forEach((a) => {
            if (a?.GroupJob === '') {
                finalArr.push(a);
            } else {
                let b = cloneDeep(a);
                let find_record = finalArr.findIndex((el) => el?.GroupJob === b?.GroupJob);
                if (find_record === -1) {
                    finalArr.push(b);
                } else {
                    if (finalArr[find_record]?.GroupJob !== finalArr[find_record]?.SrJobno) {
                        finalArr[find_record].designno = b?.designno;
                        finalArr[find_record].HUID = b?.HUID;
                    }

                    finalArr[find_record].grosswt += b?.grosswt;
                    finalArr[find_record].NetWt += b?.NetWt;
                    finalArr[find_record].LossWt += b?.LossWt;
                    finalArr[find_record].TotalAmount += b?.TotalAmount;
                    finalArr[find_record].DiscountAmt += b?.DiscountAmt;
                    finalArr[find_record].UnitCost += b?.UnitCost;
                    finalArr[find_record].MakingAmount += b?.MakingAmount;
                    finalArr[find_record].OtherCharges += b?.OtherCharges;
                    finalArr[find_record].TotalDiamondHandling += b?.TotalDiamondHandling;
                    finalArr[find_record].Quantity += b?.Quantity;
                    finalArr[find_record].Wastage += b?.Wastage;

                    finalArr[find_record].diamonds = [...finalArr[find_record]?.diamonds, ...b?.diamonds]?.flat();
                    finalArr[find_record].colorstone = [...finalArr[find_record]?.colorstone, ...b?.colorstone]?.flat();
                    finalArr[find_record].metal = [...finalArr[find_record]?.metal, ...b?.metal]?.flat();
                    finalArr[find_record].misc = [...finalArr[find_record]?.misc, ...b?.misc]?.flat();
                    finalArr[find_record].misc_0List = [...finalArr[find_record]?.misc_0List, ...b?.misc_0List]?.flat();
                    finalArr[find_record].finding = [...finalArr[find_record]?.finding, ...b?.finding]?.flat();
                    finalArr[find_record].other_details_array = [...finalArr[find_record]?.other_details_array, ...b?.other_details_array]?.flat();

                    finalArr[find_record].other_details_array_amount += b?.other_details_array_amount;

                    finalArr[find_record].totals.diamonds.Wt += b?.totals?.diamonds?.Wt;
                    finalArr[find_record].totals.diamonds.Pcs += b?.totals?.diamonds?.Pcs;
                    finalArr[find_record].totals.diamonds.Amount += b?.totals?.diamonds?.Amount;
                    finalArr[find_record].totals.diamonds.SettingAmount += b?.totals?.diamonds?.SettingAmount;

                    finalArr[find_record].totals.finding.Wt += b?.totals?.finding?.Wt;
                    finalArr[find_record].totals.finding.Rate = b?.totals?.finding?.Rate;
                    finalArr[find_record].totals.finding.Pcs += b?.totals?.finding?.Pcs;
                    finalArr[find_record].totals.finding.Amount += b?.totals?.finding?.Amount;
                    finalArr[find_record].totals.finding.SettingAmount += b?.totals?.finding?.SettingAmount;

                    finalArr[find_record].totals.colorstone.Wt += b?.totals?.colorstone?.Wt;
                    finalArr[find_record].totals.colorstone.Pcs += b?.totals?.colorstone?.Pcs;
                    finalArr[find_record].totals.colorstone.Amount += b?.totals?.colorstone?.Amount;
                    finalArr[find_record].totals.colorstone.SettingAmount += b?.totals?.colorstone?.SettingAmount;

                    finalArr[find_record].totals.misc.Wt += b?.totals?.misc?.Wt;
                    finalArr[find_record].totals.misc.Pcs += b?.totals?.misc?.Pcs;
                    finalArr[find_record].totals.misc.Amount += b?.totals?.misc?.Amount;
                    finalArr[find_record].totals.misc.SettingAmount += b?.totals?.misc?.SettingAmount;

                    finalArr[find_record].totals.misc.IsHSCODE_0_amount += b?.totals?.misc?.IsHSCODE_0_amount;
                    finalArr[find_record].totals.misc.IsHSCODE_0_pcs += b?.totals?.misc?.IsHSCODE_0_pcs;
                    finalArr[find_record].totals.misc.IsHSCODE_0_wt += b?.totals?.misc?.IsHSCODE_0_wt;

                    finalArr[find_record].totals.metal.Amount += b?.totals?.metal?.Amount;
                    finalArr[find_record].totals.metal.Wt += b?.totals?.metal?.Wt;
                    finalArr[find_record].totals.metal.Pcs += b?.totals?.metal?.Pcs;

                    finalArr[find_record].totals.metal.IsNotPrimaryMetalAmount += b?.totals?.metal?.IsNotPrimaryMetalAmount;
                    finalArr[find_record].totals.metal.IsNotPrimaryMetalPcs += b?.totals?.metal?.IsNotPrimaryMetalPcs;
                    finalArr[find_record].totals.metal.IsNotPrimaryMetalSettingAmount += b?.totals?.metal?.IsNotPrimaryMetalSettingAmount;
                    finalArr[find_record].totals.metal.IsNotPrimaryMetalWt += b?.totals?.metal?.IsNotPrimaryMetalWt;

                    finalArr[find_record].totals.metal.IsPrimaryMetalAmount += b?.totals?.metal?.IsPrimaryMetalAmount;
                    finalArr[find_record].totals.metal.IsPrimaryMetalPcs += b?.totals?.metal?.IsPrimaryMetalPcs;
                    finalArr[find_record].totals.metal.IsPrimaryMetalSettingAmount += b?.totals?.metal?.IsPrimaryMetalSettingAmount;
                    finalArr[find_record].totals.metal.IsPrimaryMetalWt += b?.totals?.metal?.IsPrimaryMetalWt;

                }
            }
        })

        datas.resultArray = finalArr;

        let darr = [];
        let darr2 = [];
        let darr3 = [];
        let darr4 = [];

        datas?.resultArray?.forEach((e) => {
            let met2 = [];
            e?.metal?.forEach((a) => {
                if (e?.GroupJob !== '') {
                    let obj = { ...a };
                    obj.GroupJob = e?.GroupJob;
                    met2?.push(obj);
                }
            })

            let met3 = [];
            met2?.forEach((a) => {
                let findrec = met3?.findIndex((el) => (el?.StockBarcode === el?.GroupJob))
                if (findrec === -1) {
                    met3?.push(a);
                } else {
                    met3[findrec].Wt += a?.Wt;
                }
            })

            if (e?.GroupJob === '') {
                return
            } else {
                e.metal = met3;
            }

        });


        datas?.json2?.forEach((el) => {
            if (el?.MasterManagement_DiamondStoneTypeid === 1) {

                if ((el?.ShapeName?.toLowerCase() === 'rnd')) {
                    darr.push(el)
                } else {
                    darr2.push(el);
                }
            }
        })


        setResult(datas);

        darr?.forEach((a) => {
            let aobj = cloneDeep(a);
            let findrec = darr3?.findIndex((al) => al?.ShapeName === aobj?.ShapeName && al?.Colorname === aobj?.Colorname && al?.QualityName === aobj?.QualityName)
            if (findrec === -1) {
                darr3.push(aobj);
            } else {
                darr3[findrec].Wt += a?.Wt;
                darr3[findrec].Pcs += a?.Pcs;
            }
        });


        let obj_ = {
            ShapeName: 'OTHERS',
            QualityName: '',
            Colorname: '',
            Wt: 0,
            Pcs: 0,
        }
        darr2?.forEach((a) => {
            obj_.Wt += a?.Wt;
            obj_.Pcs += a?.Pcs;
        })
        darr4 = [...darr3, obj_];

        setDiamondArr(darr4);
    }

    const handleImgShow = (args) => {
        if (args === 'unit') {
            if (unitFlag) setUnitFlag(false);
            else {
                setUnitFlag(true);
            }
        }
        if (args === 'dia') {
            if (diaFlag) setDiaFlag(false);
            else {
                setDiaFlag(true);
            }
        }
        if (args === 'tunch') {
            if (tunchFlag) setTunchFlag(false);
            else {
                setTunchFlag(true);
            }
        }
        if (args === 'head') {
            if (headFlag) setHeadFlag(false);
            else {
                setHeadFlag(true);
            }
        }
        if (args === 'img') {
            if (imgFlag) setImgFlag(false);
            else {
                setImgFlag(true);
            }
        }
    };

    const handleImageErrors = () => {
        setIsImageWorking(false);
    };

    // ---- Excel export trigger ----
    const handleExcelExport = () => {
        const btn = document.getElementById("packinglists-xls-button");
        if (btn) btn.click();
    };

    console.log("TCL: loadData ->  met_shp_arr", result)




    const MetalData = Object.values(
        json2Data
            ?.filter(item => item.MasterManagement_DiamondStoneTypeid === 4 || item.MasterManagement_DiamondStoneTypeid === 5)
            ?.reduce((acc, item) => {
                const shape = item.ShapeName;
                const size = parseFloat(item.SizeName) || 0;
                const purewt = Number(((item.Weight * size) / 100).toFixed(3));

                if (!acc[shape]) {
                    acc[shape] = {
                        ShapeName: shape,
                        TotalPcs: 0,
                        TotalWt: 0,
                        TotalPureWt: 0,
                        TotalAmount: 0
                    };
                }
                acc[shape].TotalPcs += item.Pcs || 0;
                acc[shape].TotalWt += item.Wt || 0;
                acc[shape].TotalPureWt += purewt;
                acc[shape].TotalAmount += item.Amount || 0;

                return acc;
            }, {})
    );

    // =====================================================================
    // ===================== EXCEL TABLE (hidden, flag aware) ==============
    // =====================================================================
    const renderExcelTable = () => {
        const R = result?.header?.CurrencyExchRate;

        const B = "1px solid #000";
        const bgColor = { backgroundColor: "#F5F5F5" };
        const bgHead = { backgroundColor: "#E8E8E8" };
        const cellB = { border: B, verticalAlign: "top" };
        const right = { textAlign: "right" };
        const center = { textAlign: "center" };
        const wrap = { wordBreak: "break-word", overflowWrap: "break-word", wordWrap: "break-word" };
        const bold = { fontWeight: "bold" };
        const tb = { ...cellB, ...bgColor };

        // dynamic columns: Sr(1) Design(1) [Diamond(6)] Metal(5) Stone(6) Labour(3) Total(1)
        const dN = diaFlag ? 6 : 0;
        const N = 2 + dN + 5 + 6 + 3 + 1;

        const unit = (v, u) => (unitFlag && v !== 0 ? ` ${u}` : "");

        // ---------- summary lists ----------
        const weights = [];
        MetalData?.forEach((e) => weights.push({ l: `FINE ${e?.ShapeName}`, v: `${(e?.TotalPureWt)?.toFixed(3)} gm` }));
        weights.push({ l: "GROSS WT", v: `${result?.mainTotal?.grosswt?.toFixed(3)} gm` });
        weights.push({ l: "NET WT", v: `${(result?.mainTotal?.NetWt + result?.mainTotal?.LossWt)?.toFixed(3)} gm` });
        weights.push({ l: "LOSS WT", v: `${result?.mainTotal?.LossWt?.toFixed(3)} gm` });
        if (diaFlag) {
            weights.push({ l: "DIAMOND WT", v: `${result?.mainTotal?.diamonds?.Pcs} / ${result?.mainTotal?.diamonds?.Wt?.toFixed(3)} cts` });
        }
        weights.push({ l: "STONE WT", v: `${result?.mainTotal?.colorstone?.Pcs} / ${result?.mainTotal?.colorstone?.Wt?.toFixed(3)} cts` });
        weights.push({ l: "MISC WT", v: `${result?.mainTotal?.misc?.IsHSCODE_0_pcs} / ${result?.mainTotal?.misc?.Wt?.toFixed(3)} gm` });

        const finalAmountText = formatAmount(
            (((result?.mainTotal?.TotalAmount + result?.header?.AddLess + result?.header?.FreightCharges) / R) + result?.allTaxesTotal)
        );

        const amounts = [];
        MetalData?.forEach((e) => amounts.push({ l: e?.ShapeName, v: formatAmount(e?.TotalAmount / R, 2) }));
        if (diaFlag) {
            amounts.push({ l: "DIAMOND", v: formatAmount(result?.mainTotal?.diamonds?.Amount / R) });
        }
        amounts.push({ l: "CST", v: formatAmount(result?.mainTotal?.colorstone?.Amount / R) });
        amounts.push({ l: "MISC", v: formatAmount(result?.mainTotal?.misc?.IsHSCODE_0_amount / R) });
        amounts.push({
            l: "MAKING",
            v: formatAmount((result?.mainTotal?.MakingAmount + result?.mainTotal?.diamonds?.SettingAmount + result?.mainTotal?.colorstone?.SettingAmount) / R),
        });
        amounts.push({ l: "OTHER", v: formatAmount(result?.mainTotal?.OtherCharges) });
        amounts.push({ l: result?.header?.AddLess > 0 ? "ADD" : "LESS", v: formatAmount(result?.header?.AddLess / R) });

        const diaList = diaFlag
            ? (diamondArr || []).map((e) => ({
                l: e?.ShapeName + " " + e?.QualityName + " " + e?.Colorname,
                v: `${e?.Pcs} / ${e?.Wt?.toFixed(3)} cts`,
            }))
            : [];

        const sumRows = Math.max(weights.length, amounts.length, diaList.length);

        // columns of the summary block: SUMMARY(8) [Diamond(5)] Remark(rest)
        const diaSpan = diaFlag ? 5 : 0;
        const remarkSpan = N - 8 - diaSpan - 4;

        // ---------- header blocks ----------
        const clean = (arr) => arr.filter((x) => x !== undefined && x !== null && String(x).trim() !== "");
        const billLines = clean([
            "Bill To,",
            result?.header?.customerfirmname,
            result?.header?.customerAddress2,
            result?.header?.customerAddress1,
            `${result?.header?.customercity1 || ""}${result?.header?.customerpincode || ""}`,
            result?.header?.customeremail1,
            result?.header?.vat_cst_pan,
            `${result?.header?.Cust_CST_STATE || ""}-${result?.header?.Cust_CST_STATE_No || ""}`,
        ]);
        const shipLines = clean([
            "Ship To,",
            result?.header?.customerfirmname,
            result?.header?.CustName,
            result?.header?.customercity,
            `${result?.header?.customercountry || ""}${result?.header?.customerpincode || ""}`,
            `Mobile No : ${result?.header?.customermobileno || ""}`,
        ]);
        const rightLines = [
            { l: "BILL NO : ", v: result?.header?.InvoiceNo },
            { l: "DATE : ", v: result?.header?.EntryDate },
            { l: `${result?.header?.HSN_No_Label || ""} : `, v: result?.header?.HSN_No },
        ];
        const custRows = Math.max(billLines.length, shipLines.length, rightLines.length);

        const createdSpan = Math.floor(4 / 2);

        return (
            <table id="packinglists-table-to-xls" style={{ borderCollapse: "collapse" }}>
                <tbody>
                    {/* ---------- Head label ---------- */}
                    <tr>
                        <td colSpan={N} style={{ ...bold, fontSize: "16px", ...bgHead }}>
                            {result?.header?.PrintHeadLabel ?? 'PACKING LIST'}
                        </td>
                    </tr>

                    {/* ---------- Company + customer header (With Header unchecked => full header) ---------- */}
                    {!headFlag && (
                        <>
                            <tr>
                                <td colSpan={N - 6} style={bold}>{result?.header?.CompanyFullName}</td>
                                <td colSpan={6} rowSpan={7} style={{ textAlign: "right", verticalAlign: "top" }} width={150} height={120}>
                                    {isImageWorking && result?.header?.PrintLogo !== "" && (
                                        <img src={result?.header?.PrintLogo} alt="" onError={handleImageErrors} width={120} height={120} />
                                    )}
                                </td>
                            </tr>
                            <tr><td colSpan={N - 6}>{result?.header?.CompanyAddress || NB}</td></tr>
                            <tr><td colSpan={N - 6}>{result?.header?.CompanyAddress2 || NB}</td></tr>
                            <tr>
                                <td colSpan={N - 6}>
                                    {result?.header?.CompanyCity}-{result?.header?.CompanyPinCode},{result?.header?.CompanyState}({result?.header?.CompanyCountry})
                                </td>
                            </tr>
                            <tr><td colSpan={N - 6}>{`T ${result?.header?.CompanyTellNo || ""}`}</td></tr>
                            <tr><td colSpan={N - 6}>{result?.header?.CompanyEmail} | {result?.header?.CompanyWebsite}</td></tr>
                            <tr>
                                <td colSpan={N - 6}>
                                    {result?.header?.Company_VAT_GST_No} | {result?.header?.Company_CST_STATE} - {result?.header?.Company_CST_STATE_No} | PAN - {result?.header?.Com_pannumber}
                                </td>
                            </tr>

                            <tr><td colSpan={N}>{NB}</td></tr>

                            {Array.from({ length: custRows }).map((_, k) => {
                                const first = k === 0;
                                const last = k === custRows - 1;
                                const top = first ? { borderTop: B } : {};
                                const bottom = last ? { borderBottom: B } : {};
                                const w1 = Math.floor(N * 0.35);
                                const w2 = Math.floor(N * 0.35);
                                const w3 = N - w1 - w2;
                                return (
                                    <tr key={`bs-${k}`}>
                                        <td colSpan={w1} style={{ borderLeft: B, borderRight: B, ...top, ...bottom, ...wrap, fontWeight: k === 1 ? "bold" : "normal" }}>
                                            {billLines[k] ?? NB}
                                        </td>
                                        <td colSpan={w2} style={{ borderRight: B, ...top, ...bottom, ...wrap, fontWeight: k === 1 ? "bold" : "normal" }}>
                                            {shipLines[k] ?? NB}
                                        </td>
                                        <td colSpan={w3} style={{ borderRight: B, ...top, ...bottom }}>
                                            {rightLines[k] ? (<><b>{rightLines[k].l}</b>{rightLines[k].v}</>) : NB}
                                        </td>
                                    </tr>
                                );
                            })}
                        </>
                    )}

                    {/* ---------- Compact header (With Header checked) ---------- */}
                    {headFlag && (
                        <>
                            <tr>
                                <td colSpan={N - 6}>To,</td>
                                <td colSpan={3} style={right}>Invoice#</td>
                                <td colSpan={3} style={bold}>: {result?.header?.InvoiceNo}</td>
                            </tr>
                            <tr>
                                <td colSpan={N - 6} style={bold}>{result?.header?.CustName?.toUpperCase()}</td>
                                <td colSpan={3} style={right}>Date</td>
                                <td colSpan={3} style={bold}>: {result?.header?.EntryDate}</td>
                            </tr>
                            <tr>
                                <td colSpan={N - 6}>{NB}</td>
                                <td colSpan={3} style={right}>{result?.header?.HSN_No_Label}</td>
                                <td colSpan={3} style={bold}>: {result?.header?.HSN_No}</td>
                            </tr>
                        </>
                    )}

                    <tr><td colSpan={N}>{NB}</td></tr>

                    {/* ---------- Table head ---------- */}
                    <tr>
                        <th rowSpan={2} width={30} style={{ ...cellB, ...bgHead, ...center }}>Sr</th>
                        <th rowSpan={2} width={150} style={{ ...cellB, ...bgHead, ...center }}>Design</th>
                        {diaFlag && <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Diamond</th>}
                        <th colSpan={5} style={{ ...cellB, ...bgHead, ...center }}>Metal</th>
                        <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Stone &amp; Misc</th>
                        <th colSpan={3} style={{ ...cellB, ...bgHead, ...center }}>Labour &amp; Other Charges</th>
                        <th rowSpan={2} width={90} style={{ ...cellB, ...bgHead, ...center }}>Total Amount</th>
                    </tr>
                    <tr>
                        {diaFlag && (
                            <>
                                <th width={80} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
                                <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
                                <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
                                <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
                                <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                                <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
                            </>
                        )}

                        <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Quality</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Gwt</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>N + L</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

                        <th width={90} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
                        <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
                        <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

                        <th width={80} style={{ ...cellB, ...bgHead, ...center }}>Charges</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
                    </tr>

                    {/* ---------- Rows ---------- */}
                    {result?.resultArray?.map((e, i) => {
                        const mergedMetals = mergeMetals(e?.metal);
                        const mergedFindings = mergeFindings(e?.finding);
                        const { findings: finalFindings, metals: finalMetals } =
                            mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);

                        // ---- Diamond lines ----
                        const diaLines = (e?.diamonds || []).map((el) => ({
                            code: el?.ShapeName,
                            size: el?.SizeName,
                            pcs: el?.Pcs,
                            wt: `${el?.Wt?.toFixed(3)}${unit(el?.Wt, "ctw")}`,
                            rate: formatAmount(el?.Rate),
                            amount: formatAmount(el?.Amount / R),
                        }));

                        // ---- Metal lines ----
                        const metalLines = [];
                        finalMetals?.forEach((el) => {
                            metalLines.push({
                                q: el?.ShapeName + " " + el?.QualityName,
                                gwt: el?.IsPrimaryMetal == 1 ? `${e?.grosswt?.toFixed(3)}${unitFlag && e?.grosswt !== 0 ? " gm" : ""}` : "",
                                nl: `${(el?.Weight)?.toFixed(3)}${unitFlag && e?.Weight !== 0 ? " gm" : ""}`,
                                rate: formatAmount(el?.Rate),
                                amount: formatAmount((el?.Amount - e?.LossAmt) / R),
                            });
                        });
                        finalFindings?.forEach((el) => {
                            metalLines.push({
                                q: e?.GroupJob !== '' ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName,
                                gwt: "",
                                nl: `${formatAmount(el?.Weight)}${unitFlag && el?.Weight !== 0 ? " gm" : ""}`,
                                rate: formatAmount(el?.Rate),
                                amount: formatAmount(el?.Amount / R),
                            });
                        });
                        if (e?.LossWt !== 0) {
                            metalLines.push({
                                q: "Loss",
                                gwt: `${(e?.LossPer)?.toFixed(3)} %`,
                                nl: `${e?.LossWt?.toFixed(3)}${unitFlag && e?.LossWt !== 0 ? " gm" : ""}`,
                                rate: formatAmount(e?.metal_rate),
                                amount: formatAmount(e?.LossAmt / R),
                            });
                        }

                        // ---- Stone & Misc lines ----
                        const stoneLines = [];
                        e?.colorstone?.forEach((el) => {
                            stoneLines.push({
                                code: el?.ShapeName,
                                size: el?.SizeName,
                                pcs: el?.Pcs,
                                wt: `${el?.Wt?.toFixed(3)}${unit(el?.Wt, "ctw")}`,
                                rate: formatAmount(el?.Rate),
                                amount: formatAmount(el?.Amount / R),
                            });
                        });
                        e?.misc_0List?.forEach((el) => {
                            stoneLines.push({
                                code: el?.ShapeName,
                                size: el?.SizeName,
                                pcs: el?.Pcs,
                                wt: `${el?.Wt?.toFixed(3)}${unit(el?.Wt, "gm")}`,
                                rate: formatAmount(el?.Rate),
                                amount: formatAmount(el?.Amount / R),
                            });
                        });

                        // ---- Labour lines ----
                        const labourLines = [];
                        if (e?.MaKingCharge_Unit !== 0) {
                            labourLines.push({
                                name: "Labour",
                                rate: formatAmount(e?.MaKingCharge_Unit),
                                amount: formatAmount(e?.MakingAmount / R),
                            });
                        }
                        e?.other_details_array?.forEach((ele) =>
                            labourLines.push({ name: ele?.label, rate: "", amount: ele?.value })
                        );
                        [e?.misc_1List, e?.misc_2List, e?.misc_3List].forEach((list) =>
                            list?.forEach((ele) => {
                                if (ele?.Amount !== 0) {
                                    labourLines.push({ name: ele?.ShapeName, rate: "", amount: formatAmount(ele?.Amount / R) });
                                }
                            })
                        );
                        if (e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount !== 0) {
                            labourLines.push({
                                name: "Setting",
                                rate: "",
                                amount: formatAmount((e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) / R),
                            });
                        }
                        if (e?.totals?.finding?.SettingAmount !== 0) {
                            labourLines.push({
                                name: "Labour",
                                rate: formatAmount(e?.totals?.finding?.SettingRate),
                                amount: formatAmount(e?.totals?.finding?.SettingAmount / R),
                            });
                        }
                        if (e?.TotalDiamondHandling !== 0) {
                            labourLines.push({ name: "Handling", rate: "", amount: formatAmount(e?.TotalDiamondHandling / R) });
                        }

                        const labourSum =
                            e?.OtherCharges + e?.TotalDiamondHandling +
                            e?.totals?.misc?.IsHSCODE_1_amount +
                            e?.totals?.misc?.IsHSCODE_2_amount +
                            e?.totals?.misc?.IsHSCODE_3_amount +
                            e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount + e?.totals?.finding?.SettingAmount + e?.MakingAmount;
                        const labourTotalText = labourSum !== 0 ? formatAmount(labourSum / R) : NB;

                        const netTot = e?.totals?.metal?.Weight + e?.totals?.finding?.Wt;
                        const stonePcsTot = e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs;
                        const stoneWtTot = e?.totals?.misc?.IsHSCODE_0_wt + e?.totals?.colorstone?.Wt;
                        const stoneAmtTot = e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount;

                        const totalAmtText = formatAmount(e?.TotalAmount / R);

                        return (
                            <React.Fragment key={i}>
                                {/* ---- detail row ---- */}
                                <tr>
                                    <td rowSpan={2} style={{ ...cellB, ...center }}>{i + 1}</td>

                                    <td rowSpan={2} style={{ ...cellB, ...wrap }}>
                                        <div>{e?.designno} &nbsp;&nbsp; {e?.SrJobno}</div>
                                        <div style={right}>{e?.MetalColor}</div>
                                        {imgFlag && e?.DesignImage ? (
                                            <div style={center}>
                                                <img src={e?.DesignImage} alt="design" width="80" height="80" onError={(ev) => handleImageError(ev)} />
                                            </div>
                                        ) : null}
                                        {e?.CertificateNo !== '' && <div style={center}>Certificate# : {e?.CertificateNo}</div>}
                                        {e?.HUID !== '' && <div style={center}>HUID : <b>{e?.HUID}</b></div>}
                                        {e?.PO !== '' && <div style={{ ...center, ...bold }}>PO : {e?.PO}</div>}
                                        {e?.lineid !== '' && <div style={center}>{e?.lineid}</div>}
                                        {tunchFlag && e?.Tunch !== '' && <div style={center}>Tunch : <b>{e?.Tunch?.toFixed(3)}</b></div>}
                                        {e?.Size !== '' && <div style={{ ...center, ...bold }}>Size : {e?.Size}</div>}
                                    </td>

                                    {/* Diamond */}
                                    {diaFlag && (
                                        <>
                                            <td style={{ ...cellB, ...wrap }}><Stack lines={diaLines} field="code" /></td>
                                            <td style={{ ...cellB, ...center }}><Stack lines={diaLines} field="size" /></td>
                                            <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="pcs" /></td>
                                            <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="wt" /></td>
                                            <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="rate" /></td>
                                            <td style={{ ...cellB, ...right, ...bold }}><Stack lines={diaLines} field="amount" /></td>
                                        </>
                                    )}

                                    {/* Metal */}
                                    <td style={{ ...cellB, ...wrap }}>
                                        <Stack lines={metalLines} field="q" />
                                        {e?.JobRemark !== '' && (
                                            <>
                                                <div>Remark :</div>
                                                <div style={bold}>{e?.JobRemark}</div>
                                            </>
                                        )}
                                    </td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="gwt" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="nl" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right, ...bold }}><Stack lines={metalLines} field="amount" /></td>

                                    {/* Stone & Misc */}
                                    <td style={{ ...cellB, ...wrap }}><Stack lines={stoneLines} field="code" /></td>
                                    <td style={{ ...cellB, ...center }}><Stack lines={stoneLines} field="size" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="pcs" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="wt" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right, ...bold }}><Stack lines={stoneLines} field="amount" /></td>

                                    {/* Labour */}
                                    <td style={{ ...cellB, ...wrap }}><Stack lines={labourLines} field="name" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={labourLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={labourLines} field="amount" /></td>

                                    {/* Total */}
                                    <td style={{ ...cellB, ...right, ...bold }}>{totalAmtText}</td>
                                </tr>

                                {/* ---- per job total row ---- */}
                                <tr>
                                    {/* Diamond totals */}
                                    {diaFlag && (
                                        <>
                                            <td style={tb}>{NB}</td>
                                            <td style={tb}>{NB}</td>
                                            <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.diamonds?.Pcs !== 0 ? e?.totals?.diamonds?.Pcs : NB}</td>
                                            <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.diamonds?.Wt !== 0 ? e?.totals?.diamonds?.Wt?.toFixed(3) : NB}</td>
                                            <td style={tb}>{NB}</td>
                                            <td style={{ ...tb, ...right, ...bold }}>
                                                {e?.totals?.diamonds?.Amount !== 0 ? formatAmount(e?.totals?.diamonds?.Amount / R) : NB}
                                            </td>
                                        </>
                                    )}

                                    {/* Metal totals */}
                                    <td style={tb}>{NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>{e?.grosswt !== 0 ? e?.grosswt?.toFixed(3) : NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>{netTot !== 0 ? netTot?.toFixed(3) : NB}</td>
                                    <td style={tb}>{NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>
                                        {e?.totals?.metal?.Amount !== 0
                                            ? formatAmount((e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) / R)
                                            : NB}
                                    </td>

                                    {/* Stone totals */}
                                    <td style={tb}>{NB}</td>
                                    <td style={tb}>{NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>{stonePcsTot !== 0 ? stonePcsTot : NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>{stoneWtTot !== 0 ? stoneWtTot?.toFixed(3) : NB}</td>
                                    <td style={tb}>{NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>{stoneAmtTot !== 0 ? formatAmount(stoneAmtTot / R) : NB}</td>

                                    {/* Labour total */}
                                    <td style={tb}>{NB}</td>
                                    <td style={tb}>{NB}</td>
                                    <td style={{ ...tb, ...right, ...bold }}>{labourTotalText}</td>

                                    {/* Total */}
                                    <td style={{ ...tb, ...right, ...bold }}>{totalAmtText}</td>
                                </tr>
                            </React.Fragment>
                        );
                    })}

                    {/* ---------- Main total ---------- */}
                    <tr>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...center, ...bold }}>Total</td>

                        {diaFlag && (
                            <>
                                <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                                <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                                <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{result?.mainTotal?.diamonds?.Pcs}</td>
                                <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{result?.mainTotal?.diamonds?.Wt?.toFixed(3)}</td>
                                <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                                <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                                    {formatAmount(result?.mainTotal?.diamonds?.Amount / R)}
                                </td>
                            </>
                        )}

                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{result?.mainTotal?.grosswt?.toFixed(3)}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {(result?.mainTotal?.metal?.Weight + result?.mainTotal?.finding?.Wt)?.toFixed(3)}
                        </td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {formatAmount((result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount) / R)}
                        </td>

                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {result?.mainTotal?.colorstone?.Pcs + result?.mainTotal?.misc?.IsHSCODE_0_pcs}
                        </td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {(result?.mainTotal?.colorstone?.Wt + result?.mainTotal?.misc?.IsHSCODE_0_wt)?.toFixed(3)}
                        </td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {formatAmount((result?.mainTotal?.misc?.IsHSCODE_0_amount + result?.mainTotal?.colorstone?.Amount) / R)}
                        </td>

                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {formatAmount(
                                (
                                    result?.mainTotal?.OtherCharges +
                                    (diaFlag ? result?.mainTotal?.TotalDiamondHandling : 0) +
                                    result?.mainTotal?.diamonds?.SettingAmount +
                                    result?.mainTotal?.colorstone?.SettingAmount +
                                    result?.mainTotal?.finding?.SettingAmount +
                                    result?.mainTotal?.MakingAmount +
                                    result?.mainTotal?.misc?.IsHSCODE_1_amount +
                                    result?.mainTotal?.misc?.IsHSCODE_2_amount +
                                    result?.mainTotal?.misc?.IsHSCODE_3_amount
                                ) / R
                            )}
                        </td>

                        <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
                            {formatAmount((result?.mainTotal?.TotalAmount + result?.mainTotal?.DiscountAmt) / R)}
                        </td>
                    </tr>

                    {/* ---------- Balance + taxes & grand total ---------- */}
                    <tr>
                        <td colSpan={N - 5} rowSpan={7} style={{ borderLeft: B, borderBottom: B, verticalAlign: "bottom" }}>
                            <div style={{ fontWeight: "bold", fontSize: "16px" }}>
                                Balance Gold: {formatAmount(generalLedgerData?.BalGold, 3)} {generalLedgerData?.BalGoldDrCr}
                            </div>
                            <div style={{ fontWeight: "bold", fontSize: "16px" }}>
                                Balance Amount: {formatAmount(generalLedgerData?.BalAmt, 2)} {generalLedgerData?.BalAmtDrCr}
                            </div>
                        </td>
                        <td colSpan={3} style={right}>Total Discount</td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(result?.mainTotal?.DiscountAmt / R)}</td>
                    </tr>
                    <tr>
                        <td colSpan={3} style={right}>Total Amount</td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(result?.mainTotal?.TotalAmount / R)}</td>
                    </tr>
                    {result?.allTaxes?.map((t, i) => (
                        <tr key={`tax-${i}`}>
                            <td colSpan={3} style={right}>{t?.name} @ {t?.per}</td>
                            <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(t?.amount)}</td>
                        </tr>
                    ))}
                    <tr>
                        <td colSpan={3} style={right}>{result?.header?.AddLess > 0 ? 'Add' : 'Less'}</td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(result?.header?.AddLess / R)}</td>
                    </tr>
                    <tr>
                        <td colSpan={3} style={right}>{result?.header?.ModeOfDel || NB}</td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(result?.header?.FreightCharges / R)}</td>
                    </tr>
                    <tr>
                        <td colSpan={3} style={{ ...right, ...bold, borderBottom: B }}>Final Amount</td>
                        <td colSpan={2} style={{ ...right, ...bold, borderRight: B, borderBottom: B }}>{finalAmountText}</td>
                    </tr>

                    <tr><td colSpan={N}>{NB}</td></tr>

                    {/* ---------- Summary block ---------- */}
                    <tr>
                        <td colSpan={8} style={{ ...cellB, ...bgColor, ...center, ...bold }}>SUMMARY</td>
                        {diaFlag && (
                            <td colSpan={diaSpan} style={{ ...cellB, ...bgColor, ...center, ...bold }}>DIAMOND DETAILS</td>
                        )}
                        <td colSpan={remarkSpan} style={{ ...cellB, ...bgColor, ...center, ...bold }}>REMARK</td>
                        <td colSpan={4} style={{ ...cellB, ...bgColor, ...center, ...bold }}>Created / Checked</td>
                    </tr>
                    {Array.from({ length: sumRows }).map((_, k) => {
                        const w = weights[k];
                        const a = amounts[k];
                        const dd = diaList[k];
                        return (
                            <tr key={`sum-${k}`}>
                                <td colSpan={2} style={{ borderLeft: B, ...bold }}>{w ? w.l : NB}</td>
                                <td colSpan={2} style={{ ...right, borderRight: B }}>{w ? w.v : NB}</td>
                                <td colSpan={2} style={bold}>{a ? a.l : NB}</td>
                                <td colSpan={2} style={{ ...right, borderRight: B }}>{a ? a.v : NB}</td>
                                {diaFlag && (
                                    <>
                                        <td colSpan={3} style={bold}>{dd ? dd.l : NB}</td>
                                        <td colSpan={2} style={{ ...right, borderRight: B }}>{dd ? dd.v : NB}</td>
                                    </>
                                )}
                                {k === 0 ? (
                                    <td
                                        colSpan={remarkSpan}
                                        rowSpan={sumRows + 1}
                                        style={{ ...cellB, ...wrap }}
                                        dangerouslySetInnerHTML={{ __html: result?.header?.PrintRemark }}
                                    />
                                ) : null}
                                {k === 0 ? (
                                    <>
                                        <td colSpan={createdSpan} rowSpan={sumRows + 1} style={{ ...cellB, verticalAlign: "bottom", ...center, fontStyle: "italic" }}>
                                            Created By
                                        </td>
                                        <td colSpan={4 - createdSpan} rowSpan={sumRows + 1} style={{ ...cellB, verticalAlign: "bottom", ...center, fontStyle: "italic" }}>
                                            Checked By
                                        </td>
                                    </>
                                ) : null}
                            </tr>
                        );
                    })}
                    <tr>
                        <td colSpan={4} style={{ ...cellB, ...bgColor }}>{NB}</td>
                        <td colSpan={2} style={{ borderTop: B, borderBottom: B, ...bgColor, ...bold }}>TOTAL</td>
                        <td colSpan={2} style={{ borderTop: B, borderBottom: B, borderRight: B, ...bgColor, ...right, ...bold }}>
                            {finalAmountText}
                        </td>
                        {diaFlag && <td colSpan={diaSpan} style={{ ...cellB, ...bgColor }}>{NB}</td>}
                    </tr>
                </tbody>
            </table>
        );
    };

    return (
        <>
            {loader ? <Loader /> : msg === '' ? <div>
                <div className='container_pcls'>
                    {/* print btn and flag */}
                    <div className=' d-flex align-items-center justify-content-end my-5 d_none_pcl_s'>
                        <div className='px-2'>
                            <input type="checkbox" onChange={() => handleImgShow('dia')} value={diaFlag} checked={diaFlag} id='diaShow' />
                            <label htmlFor="diaShow" className='user-select-none mx-1'>Diamond</label>
                        </div>
                        <div className='px-2'>
                            <input type="checkbox" onChange={() => handleImgShow('unit')} value={unitFlag} checked={unitFlag} id='unitShow' />
                            <label htmlFor="unitShow" className='user-select-none mx-1'>With Unit</label>
                        </div>
                        <div className='px-2'>
                            <input type="checkbox" onChange={() => handleImgShow('tunch')} value={tunchFlag} checked={tunchFlag} id='tunchShow' />
                            <label htmlFor="tunchShow" className='user-select-none mx-1'>With Tunch</label>
                        </div>
                        <div className='px-2'>
                            <input type="checkbox" onChange={() => handleImgShow('head')} value={headFlag} checked={headFlag} id='headShow' />
                            <label htmlFor="headShow" className='user-select-none mx-1'>With Header</label>
                        </div>
                        <div className='px-2'>
                            <input type="checkbox" onChange={() => handleImgShow('img')} value={imgFlag} checked={imgFlag} id='imgshow' />
                            <label htmlFor="imgshow" className='user-select-none mx-1'>With Image</label>
                        </div>
                        <div>
                            <Button />
                        </div>

                        {/* Excel export button (after Print button) */}
                        <div className="ps-2">
                            <button
                                type="button"
                                className="btn btn-success px-3 py-1"
                                onClick={handleExcelExport}
                            >
                                Excel
                            </button>
                        </div>
                    </div>
                    {/* print head text */}
                    <div className='headText_pcls'>
                        {result?.header?.PrintHeadLabel ?? 'PACKING LIST'}
                    </div>
                    {/* comapny header */}
                    {!headFlag && <div className='d-flex justify-content-between align-items-center px-1 fs_header_pcls'>
                        <div>
                            <div className='fs_16_pcls fw-bold py-1'>{result?.header?.CompanyFullName}</div>
                            <div>{result?.header?.CompanyAddress}</div>
                            <div>{result?.header?.CompanyAddress2}</div>
                            <div>{result?.header?.CompanyCity}-{result?.header?.CompanyPinCode},{result?.header?.CompanyState}({result?.header?.CompanyCountry})</div>
                            <div>T {result?.header?.CompanyTellNo}</div>
                            <div>{result?.header?.CompanyEmail} | {result?.header?.CompanyWebsite}</div>
                            <div>{result?.header?.Company_VAT_GST_No} | {result?.header?.Company_CST_STATE} - {result?.header?.Company_CST_STATE_No} | PAN - {result?.header?.Com_pannumber}</div>
                        </div>
                        <div>
                            {isImageWorking && <img src={result?.header?.PrintLogo} alt="#companylogo" className='companylogo_pcls' onError={handleImageErrors} />}
                        </div>
                    </div>}
                    {/* customer header */}
                    {!headFlag && <div className='d-flex  mt-1 brall_pcls brall_pcls fs_header_pcls'>
                        <div className='bright_pcls p-1' style={{ width: '35%' }}>
                            <div>Bill To,</div>
                            <div className='fs_14_pcls fw-bold'>{result?.header?.customerfirmname}</div>
                            <div>{result?.header?.customerAddress2}</div>
                            <div>{result?.header?.customerAddress1}</div>
                            <div>{result?.header?.customercity1}{result?.header?.customerpincode}</div>
                            <div>{result?.header?.customeremail1}</div>
                            <div>{result?.header?.vat_cst_pan}</div>
                            <div>{result?.header?.Cust_CST_STATE}-{result?.header?.Cust_CST_STATE_No}</div>
                        </div>
                        <div className='bright_pcls p-1' style={{ width: '35%' }}>
                            <div>Ship To,</div>
                            <div className='fs_14_pcls fw-bold'>{result?.header?.customerfirmname}</div>
                            <div>{result?.header?.CustName}</div>
                            <div>{result?.header?.customercity}</div>
                            <div>{result?.header?.customercountry}{result?.header?.customerpincode}</div>
                            <div>Mobile No : {result?.header?.customermobileno}</div>
                        </div>
                        <div className='p-1' style={{ width: '30%' }}>
                            <div className='d-flex align-items-center'><div className='fw-bold billbox_pcls'>BILL NO </div><div>{result?.header?.InvoiceNo}</div></div>
                            <div className='d-flex align-items-center'><div className='fw-bold billbox_pcls'>DATE </div><div>{result?.header?.EntryDate}</div></div>
                            <div className='d-flex align-items-center'><div className='fw-bold billbox_pcls'>{result?.header?.HSN_No_Label} </div><div>{result?.header?.HSN_No}</div></div>
                        </div>
                    </div>}
                    {
                        headFlag &&
                        <div className='d-flex justify-content-between align-items-center p-2'>
                            <div className='p-2'>
                                <div className='h_head_pcls fs_h_head2 p-1'>To,</div>
                                <div className='fw-bold fs_h_head2 p-1'>{result?.header?.CustName?.toUpperCase()}</div>
                            </div>
                            <div>
                                <div className='d-flex align-items-center p-1'>
                                    <div className='h_head_pcls w_h_head'>Invoice#</div>
                                    <div className='fw-bold fs_h_head2'>: &nbsp;&nbsp;{result?.header?.InvoiceNo}</div>
                                </div>
                                <div className='d-flex align-items-center p-1'>
                                    <div className='h_head_pcls w_h_head'>Date</div>
                                    <div className='fw-bold fs_h_head2'>: &nbsp;&nbsp;{result?.header?.EntryDate}</div>
                                </div>
                                <div className='d-flex align-items-center p-1'>
                                    <div className='h_head_pcls w_h_head'>{result?.header?.HSN_No_Label}</div>
                                    <div className='fw-bold fs_h_head2'>: &nbsp;&nbsp;{result?.header?.HSN_No}</div>
                                </div>
                            </div>
                        </div>
                    }
                    {/* table */}
                    <div className='mt-1 '>
                        {/* table head */}
                        <div className='d-flex thead_pcls bbottom_pcls tb_fs_pcls' style={{ borderTop: '1px solid black', borderLeft: '1px solid black', borderRight: '1px solid black' }}>
                            <div className='col1_pcls centerall_pcls bright_pcls'>Sr</div>
                            <div className='col2_pcls centerall_pcls bright_pcls' style={{ width: !diaFlag ? '14%' : '11%' }}>Design</div>
                            {diaFlag && (
                                <div className='col3_pcls bright_pcls'>
                                    <div className='w-100 centerall_pcls bbottom_pcls'>Diamond</div>
                                    <div className='d-flex w-100'>
                                        <div className='dcol1_pcls centerall_pcls bright_pcls'>Code</div>
                                        <div className='dcol2_pcls centerall_pcls bright_pcls'>Size</div>
                                        <div className='dcol3_pcls centerall_pcls bright_pcls'>Pcs</div>
                                        <div className='dcol4_pcls centerall_pcls bright_pcls'>Wt</div>
                                        <div className='dcol5_pcls centerall_pcls bright_pcls'>Rate</div>
                                        <div className='dcol6_pcls centerall_pcls'>Amount</div>
                                    </div>
                                </div>
                            )}
                            <div className='col4_pcls bright_pcls' style={{ width: !diaFlag ? '26%' : '22%' }}>
                                <div className='w-100 centerall_pcls bbottom_pcls'>Metal</div>
                                <div className='d-flex w-100'>
                                    <div className='mcol1_pcls centerall_pcls bright_pcls'>Quality</div>
                                    <div className='mcol2_pcls centerall_pcls bright_pcls'>Gwt</div>
                                    <div className='mcol3_pcls centerall_pcls bright_pcls'>N + L</div>
                                    <div className='mcol4_pcls centerall_pcls bright_pcls'>Rate</div>
                                    <div className='mcol5_pcls centerall_pcls '>Amount</div>
                                </div>
                            </div>
                            <div className='col5_pcls bright_pcls' style={{ width: !diaFlag ? '26%' : '22%' }}>
                                <div className='w-100 centerall_pcls bbottom_pcls'>Stone & Misc</div>
                                <div className='d-flex w-100'>
                                    <div className='dcol1_pcls centerall_pcls bright_pcls'>Code</div>
                                    <div className='dcol2_pcls centerall_pcls bright_pcls'>Size</div>
                                    <div className='dcol3_pcls centerall_pcls bright_pcls'>Pcs</div>
                                    <div className='dcol4_pcls centerall_pcls bright_pcls'>Wt</div>
                                    <div className='dcol5_pcls centerall_pcls bright_pcls'>Rate</div>
                                    <div className='dcol6_pcls centerall_pcls'>Amount</div>
                                </div>
                            </div>
                            <div className='col6_pcls bright_pcls' style={{ width: !diaFlag ? '20%' : '15%' }}>
                                <div className='centerall_pcls w-100 bbottom_pcls'>Labour & Other Charges</div>
                                <div className='d-flex w-100'>
                                    <div className='lcol1_pcls centerall_pcls bright_pcls'>Charges</div>
                                    <div className='lcol1_pcls centerall_pcls bright_pcls'>Rate</div>
                                    <div className='lcol1_pcls centerall_pcls'>Amount</div>
                                </div>
                            </div>
                            <div className='col7_pcls centerall_pcls' style={{ width: !diaFlag ? '12%' : '6%' }}>Total Amount</div>
                        </div>
                        {/* table rows */}
                        {
                            result?.resultArray?.map((e, i) => {

                                const mergedMetals = mergeMetals(e?.metal);
                                const mergedFindings = mergeFindings(e?.finding);

                                const { findings: finalFindings, metals: finalMetals } =
                                    mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);
                                return (
                                    <div className='d-flex tbody_pcls bbottom_pcls tb_fs_pcls pbia_s border-top' style={{ borderLeft: '1px solid black', borderRight: '1px solid black' }}>
                                        <div className='col1_pcls centerall_pcls bright_pcls'>{i + 1}</div>
                                        <div className='col2_pcls start_top_pcls flex-column bright_pcls pt-1' style={{ width: !diaFlag ? '14%' : '11%' }}>
                                            <div className='d-flex flex-wrap justify-content-between align-items-center w-100 text-break pdl_pcls pdr_pcls'>
                                                <div>{e?.designno}</div>
                                                <div>{e?.SrJobno}</div>
                                            </div>
                                            <div className='d-flex flex-wrap justify-content-end w-100 text-break pdr_pcls'>{e?.MetalColor}</div>
                                            {imgFlag ? (
                                                <div>
                                                    <img src={e?.DesignImage} onError={(e) => handleImageError(e)} alt="design" className='designimg_pcls' />
                                                </div>
                                            ) : (
                                                ""
                                            )}
                                            {e?.CertificateNo !== '' && <div className='centerall_pcls text-break w-100'>Certificate# : {e?.CertificateNo}</div>}
                                            {e?.HUID !== '' && <div className='centerall_pcls w-100 text-break'>HUID : <span className='fw-bold'>{e?.HUID}</span></div>}
                                            {e?.PO !== '' && <div className='centerall_pcls w-100 fw-bold text-break'>PO : {e?.PO}</div>}
                                            {e?.lineid !== '' && <div className='centerall_pcls w-100 text-break'>{e?.lineid}</div>}
                                            {tunchFlag && <> {e?.Tunch !== '' && <div className='centerall_pcls w-100 text-break'>Tunch : <span className='fw-bold'>{e?.Tunch?.toFixed(3)}</span></div>} </>}
                                            {e?.Size !== '' && <div className='centerall_pcls w-100 text-break'><span className='fw-bold'>Size : {e?.Size}</span></div>}
                                        </div>

                                        {diaFlag && (
                                            <div className='col3_pcls d-flex flex-column justify-content-between bright_pcls' >
                                                <div>
                                                    {
                                                        e?.diamonds?.map((el, ind) => {
                                                            return (
                                                                <div className='d-flex w-100' key={ind}>
                                                                    <div className='dcol1_pcls start_center_pcls pdl_pcls linHig10'>{el?.ShapeName}</div>
                                                                    <div className='dcol2_pcls start_center_pcls pdl_pcls linHig10'>{el?.SizeName}</div>
                                                                    <div className='dcol3_pcls end_pcls pdr_pcls linHig10'>{el?.Pcs}</div>
                                                                    <div className='dcol4_pcls end_pcls pdr_pcls text-break linHig10' >{el?.Wt?.toFixed(3)} {unitFlag && <> {el?.Wt !== 0 && 'ctw'} </>}</div>
                                                                    <div className='dcol5_pcls end_pcls pdr_pcls linHig10'>{formatAmount(el?.Rate)}</div>
                                                                    <div className='dcol6_pcls end_pcls pdr_pcls fw-bold linHig10 '>{formatAmount((el?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                                </div>
                                                            )
                                                        })
                                                    }
                                                </div>
                                                <div className='d-flex w-100 btop_pcls bg_pcls fw-bold'>
                                                    <div className='dcol1_pcls'>&nbsp;</div>
                                                    <div className='dcol2_pcls'></div>
                                                    <div className='dcol3_pcls end_pcls pdr_pcls'>{e?.totals?.diamonds?.Pcs !== 0 && e?.totals?.diamonds?.Pcs}</div>
                                                    <div className='dcol4_pcls end_pcls pdr_pcls'>{e?.totals?.diamonds?.Wt !== 0 && e?.totals?.diamonds?.Wt?.toFixed(3)}</div>
                                                    <div className='end_pcls pdr_pcls' style={{ width: '37%' }}>{e?.totals?.diamonds?.Amount !== 0 && formatAmount((e?.totals?.diamonds?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                </div>
                                            </div>
                                        )}

                                        <div className='col4_pcls  d-flex flex-column justify-content-between bright_pcls' style={{ width: !diaFlag ? '26%' : '22%' }}>
                                            <div>
                                                {
                                                    finalMetals?.map((el, ind) => {
                                                        return (
                                                            <div className='d-flex w-100' key={ind}>
                                                                <div className='mcol1_pcls start_center_pcls pdl_pcls text-break linHig10'>{el?.ShapeName + " " + el?.QualityName}</div>
                                                                <div className='mcol2_pcls end_pcls pdr_pcls text-break linHig10'>{el?.IsPrimaryMetal == 1 && e?.grosswt?.toFixed(3)} {unitFlag && el?.IsPrimaryMetal == 1 && <> {e?.grosswt !== 0 && 'gm'} </>}</div>
                                                                {/* <div className='mcol3_pcls end_pcls pdr_pcls text-break linHig10'>{(e?.NetWt - e?.totals?.finding?.Wt)?.toFixed(3)} { unitFlag && <>{(e?.NetWt - e?.totals?.finding?.Wt) !== 0 && 'gm'}</>}</div> */}
                                                                <div className='mcol3_pcls end_pcls pdr_pcls text-break linHig10'>{(el?.Weight)?.toFixed(3)} {unitFlag && <>{(e?.Weight) !== 0 && 'gm'}</>}</div>
                                                                <div className='mcol4_pcls end_pcls pdr_pcls linHig10'>{formatAmount(el?.Rate)}</div>
                                                                <div className='mcol5_pcls end_pcls pdr_pcls fw-bold linHig10'>{formatAmount((((el?.Amount - (e?.LossAmt))) / result?.header?.CurrencyExchRate))}</div>
                                                            </div>
                                                        )
                                                    })
                                                }
                                                {
                                                    finalFindings?.map((el, ind) => {
                                                        return (
                                                            <div className='d-flex w-100 text-break' >
                                                                <div className='mcol1_pcls start_center_pcls pdl_pcls text-break' style={{ width: '39%' }}>{e?.GroupJob !== '' ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName}</div>
                                                                <div className='mcol3_pcls end_pcls pdr_pcls text-break'> {formatAmount(el?.Weight)} {unitFlag && <>{el?.Weight !== 0 && 'gm'}</>}</div>
                                                                <div className='mcol4_pcls end_pcls pdr_pcls'>{formatAmount(el?.Rate)}</div>
                                                                <div className='mcol5_pcls end_pcls pdr_pcls fw-bold'>{formatAmount((el?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                            </div>

                                                        )
                                                    })


                                                }
                                                {e?.LossWt !== 0 && <div className='d-flex w-100 pt-1'>
                                                    <div className='mcol1_pcls start_center_pcls pdl_pcls'>Loss</div>
                                                    <div className='mcol2_pcls end_pcls pdr_pcls linHig10'>{(e?.LossPer)?.toFixed(3)} %</div>
                                                    <div className='mcol3_pcls end_pcls pdr_pcls text-break linHig10'>{e?.LossWt?.toFixed(3)} {unitFlag && <>{e?.LossWt !== 0 && 'gm'}</>}</div>
                                                    <div className='mcol4_pcls end_pcls pdr_pcls linHig10'>{formatAmount(e?.metal_rate)}</div>
                                                    <div className='mcol5_pcls end_pcls pdr_pcls fw-bold linHig10'>{formatAmount((e?.LossAmt / result?.header?.CurrencyExchRate))}</div>
                                                </div>}
                                                {e?.JobRemark !== '' && <div className=' w-100 pt-2'>
                                                    <div className='ps-1 start_center_pcls '>Remark :</div>
                                                    <div className='ps-1 fw-bold start_center_pcls '>{e?.JobRemark}</div>
                                                </div>}
                                            </div>
                                            <div className='d-flex w-100 btop_pcls bg_pcls fw-bold'>
                                                <div className='mcol1_pcls '>&nbsp;</div>
                                                <div className='mcol2_pcls end_pcls pdr_pcls'>{e?.grosswt !== 0 && e?.grosswt?.toFixed(3)}</div>
                                                <div className='mcol3_pcls end_pcls pdr_pcls'>{(e?.totals?.metal?.Weight + e?.totals?.finding?.Wt) !== 0 && (e?.totals?.metal?.Weight + e?.totals?.finding?.Wt)?.toFixed(3)}</div>
                                                <div className='end_pcls pdr_pcls' style={{ width: '45%' }}>{e?.totals?.metal?.Amount !== 0 && formatAmount(((e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) / result?.header?.CurrencyExchRate))}</div>
                                            </div>
                                        </div>

                                        <div className='col5_pcls  d-flex flex-column justify-content-between bright_pcls' style={{ width: !diaFlag ? '26%' : '22%' }}>
                                            <div>
                                                {
                                                    e?.colorstone?.map((el, ind) => {
                                                        return (
                                                            <div className='d-flex w-100' key={ind}>
                                                                <div className='dcol1_pcls start_center_pcls pdl_pcls linHig10'>{el?.ShapeName}</div>
                                                                <div className='dcol2_pcls start_center_pcls pdl_pcls linHig10'>{el?.SizeName}</div>
                                                                <div className='dcol3_pcls end_pcls pdr_pcls linHig10'>{el?.Pcs}</div>
                                                                <div className='dcol4_pcls end_pcls pdr_pcls text-break linHig10'>{el?.Wt?.toFixed(3)} {unitFlag && <> {el?.Wt !== 0 && 'ctw'} </>}</div>
                                                                <div className='dcol5_pcls end_pcls pdr_pcls'>{formatAmount(el?.Rate)}</div>
                                                                <div className='dcol6_pcls end_pcls pdr_pcls fw-bold'>{formatAmount((el?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                            </div>
                                                        )
                                                    })
                                                }
                                                {
                                                    e?.misc_0List?.map((el, ind) => {
                                                        return (
                                                            <div className='d-flex w-100' key={ind}>
                                                                <div className='dcol1_pcls start_center_pcls pdl_pcls linHig10'>{el?.ShapeName}</div>
                                                                <div className='dcol2_pcls start_center_pcls pdl_pcls linHig10'>{el?.SizeName}</div>
                                                                <div className='dcol3_pcls end_pcls pdr_pcls linHig10'>{el?.Pcs}</div>
                                                                <div className='dcol4_pcls end_pcls pdr_pcls text-break linHig10'>{el?.Wt?.toFixed(3)} {unitFlag && <>{el?.Wt !== 0 && 'gm'}</>}</div>
                                                                <div className='dcol5_pcls end_pcls pdr_pcls linHig10'>{formatAmount(el?.Rate)}</div>
                                                                <div className='dcol6_pcls end_pcls pdr_pcls fw-bold linHig10'>{formatAmount((el?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                            </div>
                                                        )
                                                    })
                                                }
                                            </div>
                                            <div className='d-flex w-100 btop_pcls bg_pcls fw-bold'>
                                                <div className='dcol1_pcls'>&nbsp;</div>
                                                <div className='dcol2_pcls'></div>
                                                <div className='dcol3_pcls end_pcls pdr_pcls'>{(e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs) !== 0 && (e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs)}</div>
                                                <div className='dcol4_pcls end_pcls pdr_pcls'>{(e?.totals?.misc?.IsHSCODE_0_wt + e?.totals?.colorstone?.Wt) !== 0 && (e?.totals?.colorstone?.Wt + e?.totals?.misc?.IsHSCODE_0_wt)?.toFixed(3)}</div>
                                                <div className='end_pcls pdr_pcls' style={{ width: '37%' }}>{(e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount) !== 0 && formatAmount(((e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount) / result?.header?.CurrencyExchRate))}</div>
                                            </div>
                                        </div>

                                        <div className='col6_pcls  d-flex flex-column justify-content-between bright_pcls' style={{ width: !diaFlag ? '20%' : '15%' }}>
                                            <div>
                                                {(e?.MaKingCharge_Unit !== 0) && <div className='d-flex w-100'>
                                                    <div className='lcol1_pcls start_center_pcls pdl_pcls'>Labour</div>
                                                    <div className='lcol1_pcls end_pcls pdr_pcls'>{formatAmount(e?.MaKingCharge_Unit)}</div>
                                                    <div className='lcol1_pcls end_pcls pdr_pcls'>{formatAmount((e?.MakingAmount / result?.header?.CurrencyExchRate))}</div>
                                                </div>}

                                                {
                                                    e?.other_details_array?.map((ele, inds) => {
                                                        return (
                                                            <div className='d-flex w-100' key={inds}>
                                                                <div className='w-75 start_center_pcls pdl_pcls text-break'>{ele?.label}</div>
                                                                <div className='w-25 end_pcls pdr_pcls'>{ele?.value}</div>
                                                            </div>
                                                        )
                                                    })
                                                }
                                                {
                                                    e?.misc_1List?.map((ele, inds) => {
                                                        return (
                                                            <>
                                                                {ele?.Amount !== 0 && <div className='d-flex w-100' key={inds}>
                                                                    <div className='w-50 start_center_pcls pdl_pcls text-break'>{ele?.ShapeName}</div>
                                                                    <div className='w-50 end_pcls pdr_pcls'>{formatAmount((ele?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                                </div>}
                                                            </>
                                                        )
                                                    })
                                                }
                                                {
                                                    e?.misc_2List?.map((ele, inds) => {
                                                        return (
                                                            <>
                                                                {ele?.Amount !== 0 && <div className='d-flex w-100' key={inds}>
                                                                    <div className='w-50 start_center_pcls pdl_pcls text-break'>{ele?.ShapeName}</div>
                                                                    <div className='w-50 end_pcls pdr_pcls'>{formatAmount((ele?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                                </div>}
                                                            </>
                                                        )
                                                    })
                                                }
                                                {
                                                    e?.misc_3List?.map((ele, inds) => {
                                                        return (
                                                            <>
                                                                {ele?.Amount !== 0 && <div className='d-flex w-100' key={inds}>
                                                                    <div className='w-50 start_center_pcls pdl_pcls text-break'>{ele?.ShapeName}</div>
                                                                    <div className='w-50 end_pcls pdr_pcls'>{formatAmount((ele?.Amount / result?.header?.CurrencyExchRate))}</div>
                                                                </div>}
                                                            </>
                                                        )
                                                    })
                                                }
                                                {(e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) !== 0 && <div className='d-flex w-100'>
                                                    <div className='w-50 start_center_pcls pdl_pcls text-break'>Setting</div>
                                                    <div className='w-50 end_pcls pdr_pcls'>{(formatAmount(((e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) / result?.header?.CurrencyExchRate)))}</div>
                                                </div>}
                                                {(e?.totals?.finding?.SettingAmount) !== 0 && <div className='d-flex w-100'>
                                                    <div className='lcol1_pcls start_center_pcls pdl_pcls text-break'>Labour</div>
                                                    <div className='lcol1_pcls end_pcls pdr_pcls text-break'>{formatAmount(e?.totals?.finding?.SettingRate)}</div>
                                                    <div className='lcol1_pcls end_pcls pdr_pcls'>{(formatAmount((e?.totals?.finding?.SettingAmount / result?.header?.CurrencyExchRate)))}</div>
                                                </div>}

                                                {(e?.TotalDiamondHandling !== 0) && <div className='d-flex w-100'>
                                                    <div className='w-50 start_center_pcls pdl_pcls'>Handling</div>
                                                    <div className='w-50 end_pcls pdr_pcls'>{formatAmount((e?.TotalDiamondHandling / result?.header?.CurrencyExchRate))}</div>
                                                </div>
                                                }
                                            </div>
                                            <div className='d-flex w-100 btop_pcls bg_pcls fw-bold'>
                                                <div className='w-100 end_pcls pdr_pcls'>&nbsp;{(
                                                    (e?.OtherCharges + e?.TotalDiamondHandling +
                                                        e?.totals?.misc?.IsHSCODE_1_amount +
                                                        e?.totals?.misc?.IsHSCODE_2_amount +
                                                        e?.totals?.misc?.IsHSCODE_3_amount +
                                                        e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount + e?.totals?.finding?.SettingAmount + e?.MakingAmount)) !== 0 && formatAmount(((e?.OtherCharges + e?.TotalDiamondHandling +
                                                            e?.totals?.misc?.IsHSCODE_1_amount +
                                                            e?.totals?.misc?.IsHSCODE_2_amount +
                                                            e?.totals?.misc?.IsHSCODE_3_amount +
                                                            e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount + e?.totals?.finding?.SettingAmount + e?.MakingAmount) / result?.header?.CurrencyExchRate))}</div>
                                            </div>
                                        </div>

                                        <div className='col7_pcls   d-flex flex-column justify-content-between' style={{ width: !diaFlag ? '12%' : '6%' }}>
                                            <div className='start_pcls pdr_pcls fw-bold'>{formatAmount(((e?.TotalAmount) / result?.header?.CurrencyExchRate))}</div>
                                            <div className='start_pcls btop_pcls bg_pcls pdr_pcls fw-bold'>&nbsp;{formatAmount(((e?.TotalAmount) / result?.header?.CurrencyExchRate))}</div>
                                        </div>

                                    </div>
                                )
                            })
                        }
                        {/* main total */}
                        <div className='d-flex thead_pcls bbottom_pcls tb_fs_pcls' style={{ borderBottom: '1px solid black', borderLeft: '1px solid black', borderRight: '1px solid black' }}>
                            <div className='col1_pcls bright_pcls'></div>
                            <div className='col2_pcls centerall_pcls  bright_pcls' style={{ width: !diaFlag ? '14%' : '11%' }}>Total</div>
                            {diaFlag && (
                                <div className='col3_pcls bright_pcls'>
                                    <div className='d-flex w-100'>
                                        <div className='dcol1_pcls centerall_pcls '></div>
                                        <div className='dcol2_pcls centerall_pcls '></div>
                                        <div className='dcol3_pcls end_pcls pdr_pcls '>{result?.mainTotal?.diamonds?.Pcs}</div>
                                        <div className='dcol4_pcls end_pcls pdr_pcls '>{result?.mainTotal?.diamonds?.Wt?.toFixed(3)}</div>
                                        <div className='dcol6_pcls end_pcls pdr_pcls' style={{ width: '37%' }}>{formatAmount((result?.mainTotal?.diamonds?.Amount / result?.header?.CurrencyExchRate))}</div>
                                    </div>
                                </div>
                            )}
                            <div className='col4_pcls bright_pcls' style={{ width: !diaFlag ? '26%' : '22%' }}>
                                <div className='d-flex w-100'>
                                    <div className='mcol1_pcls  '></div>
                                    <div className='mcol2_pcls end_pcls pdr_pcls '>{result?.mainTotal?.grosswt?.toFixed(3)}</div>
                                    <div className='mcol3_pcls end_pcls pdr_pcls '>{(result?.mainTotal?.metal?.Weight + result?.mainTotal?.finding?.Wt)?.toFixed(3)}</div>
                                    <div className='end_pcls pdr_pcls' style={{ width: '45%' }}>{formatAmount(((result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount) / result?.header?.CurrencyExchRate))}</div>
                                </div>
                            </div>
                            <div className='col5_pcls bright_pcls' style={{ width: !diaFlag ? '26%' : '22%' }}>
                                <div className='d-flex w-100'>
                                    <div className='dcol1_pcls centerall_pcls '></div>
                                    <div className='dcol2_pcls centerall_pcls '></div>
                                    <div className='dcol3_pcls end_pcls pdr_pcls '>{(result?.mainTotal?.colorstone?.Pcs + result?.mainTotal?.misc?.IsHSCODE_0_pcs)}</div>
                                    <div className='dcol4_pcls end_pcls pdr_pcls '>{(result?.mainTotal?.colorstone?.Wt + result?.mainTotal?.misc?.IsHSCODE_0_wt)?.toFixed(3)}</div>
                                    <div className=' end_pcls pdr_pcls' style={{ width: '37%' }}>{formatAmount(((result?.mainTotal?.misc?.IsHSCODE_0_amount + result?.mainTotal?.colorstone?.Amount) / result?.header?.CurrencyExchRate))}</div>
                                </div>
                            </div>
                            <div className='col6_pcls bright_pcls' style={{ width: !diaFlag ? '20%' : '15%' }}>
                                <div className='d-flex w-100'>
                                    <div className='w-100 end_pcls pdr_pcls'>{formatAmount((((
                                        result?.mainTotal?.OtherCharges +
                                        (diaFlag ? (result?.mainTotal?.TotalDiamondHandling) : 0) +
                                        result?.mainTotal?.diamonds?.SettingAmount +
                                        result?.mainTotal?.colorstone?.SettingAmount +
                                        result?.mainTotal?.finding?.SettingAmount +
                                        result?.mainTotal?.MakingAmount +
                                        result?.mainTotal?.misc?.IsHSCODE_1_amount +
                                        result?.mainTotal?.misc?.IsHSCODE_2_amount +
                                        result?.mainTotal?.misc?.IsHSCODE_3_amount)) / result?.header?.CurrencyExchRate))}</div>
                                </div>
                            </div>
                            <div className='col7_pcls end_pcls pdr_pcls' style={{ width: !diaFlag ? '12%' : '6%' }}>{formatAmount((((result?.mainTotal?.TotalAmount) + result?.mainTotal?.DiscountAmt) / result?.header?.CurrencyExchRate))}</div>
                        </div>
                        {/* taxes and grand total */}
                        <div className='d-flex justify-content-end align-items-end' style={{ borderBottom: '1px solid black', borderLeft: '1px solid black', borderRight: '1px solid black' }}>
                            <div className='GoldRet-cont' style={{ width: "86%", paddingLeft: "7px", paddingBottom: " 7px" }}>
                                <div className='GoldRet' style={{ fontWeight: "bold", fontSize: "16px", marginBottom: "3px" }}>Balance Gold: <span>{formatAmount(generalLedgerData?.BalGold, 3)} {" "} {generalLedgerData?.BalGoldDrCr}</span></div>
                                <div className='GoldRet' style={{ fontWeight: "bold", fontSize: "16px" }}>Balance Amount: <span>{formatAmount(generalLedgerData?.BalAmt, 2)} {" "} {generalLedgerData?.BalAmtDrCr}</span></div>
                            </div>
                            <div style={{ width: '14%' }}>
                                <div className='w-100 d-flex align-items-center tb_fs_pcls'>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>Total Discount</div>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{formatAmount((result?.mainTotal?.DiscountAmt / result?.header?.CurrencyExchRate))}</div>
                                </div>
                                <div className='w-100 d-flex align-items-center tb_fs_pcls' >
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>Total Amount</div>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{formatAmount((result?.mainTotal?.TotalAmount / result?.header?.CurrencyExchRate))}</div>
                                </div>
                                {result?.allTaxes?.map((e, i) => {
                                    return <div className='w-100 d-flex align-items-center tb_fs_pcls' key={i}>
                                        <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{e?.name} @ {e?.per}</div>
                                        <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{formatAmount((e?.amount))}</div>
                                    </div>
                                })}
                                <div className='w-100 d-flex align-items-center tb_fs_pcls'>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{result?.header?.AddLess > 0 ? 'Add' : 'Less'}</div>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{formatAmount((result?.header?.AddLess / result?.header?.CurrencyExchRate))}</div>
                                </div>
                                <div className='w-100 d-flex align-items-center tb_fs_pcls'>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{result?.header?.ModeOfDel}</div>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{formatAmount((result?.header?.FreightCharges / result?.header?.CurrencyExchRate))}</div>
                                </div>
                                <div className='w-100 d-flex align-items-center tb_fs_pcls fw-bold'>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>Final Amount</div>
                                    <div style={{ width: '50%' }} className='end_pcls pdr_pcls'>{formatAmount(((((result?.mainTotal?.TotalAmount + result?.header?.AddLess + result?.header?.FreightCharges) / result?.header?.CurrencyExchRate) + result?.allTaxesTotal)))}</div>
                                </div>
                            </div>
                        </div>
                        {/* footer & summary */}
                    </div>
                    <div className='d-flex w-100 mt-1 border-top'>
                        <div className='col1_s_pcls '>
                            <div className='fw-bold centerall_pcls bg_c_pcls bright_pcls bbottom_pcls bleft_pcls'>SUMMARY</div>
                            <div className='d-flex align-items-center w-100'>
                                <div className='w-50 tb_fs_pcls bright_pcls bbottom_pcls bleft_pcls'>
                                    {
                                        MetalData?.map((e, i) => {
                                            return <div className="d-flex align-items-center text-break" key={i}>
                                                <p className="w-50 ps-1 fw-bold">FINE {e?.ShapeName}</p>
                                                <p className="w-50 pe-1 end_pcls"> {(e?.TotalPureWt)?.toFixed(3)} gm </p>
                                            </div>
                                        })
                                    }
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>GROSS WT</div>
                                        <div className='w-50 pe-1 end_pcls'>{result?.mainTotal?.grosswt?.toFixed(3)} gm</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>NET WT</div>
                                        <div className='w-50 pe-1 end_pcls'>{(
                                            result?.mainTotal?.NetWt +
                                            result?.mainTotal?.LossWt
                                        )?.toFixed(3)}{" "} gm</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>LOSS WT</div>
                                        <div className='w-50 pe-1 end_pcls'>{result?.mainTotal?.LossWt?.toFixed(3)} gm</div>
                                    </div>
                                    {diaFlag && (
                                        <div className='d-flex align-items-center text-break'>
                                            <div className='w-50 ps-1 fw-bold'>DIAMOND WT</div>
                                            <div className='w-50 pe-1 end_pcls'>{result?.mainTotal?.diamonds?.Pcs} / {result?.mainTotal?.diamonds?.Wt?.toFixed(3)} cts</div>
                                        </div>
                                    )}
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>STONE WT</div>
                                        <div className='w-50 pe-1 end_pcls'>{result?.mainTotal?.colorstone?.Pcs} / {result?.mainTotal?.colorstone?.Wt?.toFixed(3)} cts</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>MISC WT</div>
                                        <div className='w-50 pe-1 end_pcls'>{result?.mainTotal?.misc?.IsHSCODE_0_pcs} / {result?.mainTotal?.misc?.Wt?.toFixed(3)} gm</div>
                                    </div>
                                    <div className='d-flex align-items-center btop_pcls text-break bg_c_pcls'>
                                        <div className='w-50 ps-1 fw-bold'>&nbsp;</div>
                                        <div className='w-50 pe-1 end_pcls'></div>
                                    </div>
                                </div>
                                <div className='w-50 tb_fs_pcls bright_pcls bbottom_pcls'>
                                    {MetalData?.map((e, i) => {
                                        return (
                                            <div key={i} className="d-flex align-items-center text-break">
                                                <p className="w-50 ps-1 fw-bold">{e?.ShapeName}</p>
                                                <p className="w-50 pe-1 end_pcls">
                                                    {" "}
                                                    {formatAmount(e?.TotalAmount / result?.header?.CurrencyExchRate, 2)}
                                                </p>
                                            </div>
                                        )
                                    })}
                                    {diaFlag && (
                                        <div className='d-flex align-items-center text-break'>
                                            <div className='w-50 ps-1 fw-bold'>DIAMOND</div>
                                            <div className='w-50 pe-1 end_pcls'>{formatAmount((result?.mainTotal?.diamonds?.Amount / result?.header?.CurrencyExchRate))}</div>
                                        </div>
                                    )}
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>CST</div>
                                        <div className='w-50 pe-1 end_pcls'>{formatAmount((result?.mainTotal?.colorstone?.Amount / result?.header?.CurrencyExchRate))}</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>MISC</div>
                                        <div className='w-50 pe-1 end_pcls'>{formatAmount((result?.mainTotal?.misc?.IsHSCODE_0_amount / result?.header?.CurrencyExchRate))}</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>MAKING</div>
                                        <div className='w-50 pe-1 end_pcls'>{formatAmount(((result?.mainTotal?.MakingAmount + result?.mainTotal?.diamonds?.SettingAmount + result?.mainTotal?.colorstone?.SettingAmount) / result?.header?.CurrencyExchRate))}</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>OTHER</div>
                                        <div className='w-50 pe-1 end_pcls'>{formatAmount(((result?.mainTotal?.OtherCharges)))}</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break'>
                                        <div className='w-50 ps-1 fw-bold'>{result?.header?.AddLess > 0 ? 'ADD' : 'LESS'}</div>
                                        <div className='w-50 pe-1 end_pcls'>{formatAmount((result?.header?.AddLess / result?.header?.CurrencyExchRate))}</div>
                                    </div>
                                    <div className='d-flex align-items-center text-break btop_pcls bg_c_pcls'>
                                        <div className='w-50 ps-1 fw-bold'>TOTAL</div>
                                        <div className='w-50 pe-1 end_pcls'>{formatAmount(((((result?.mainTotal?.TotalAmount + result?.header?.AddLess + result?.header?.FreightCharges) / result?.header?.CurrencyExchRate) + result?.allTaxesTotal)))}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {diaFlag && (
                            <div className='col2_s_pcls'>
                                <div className='fw-bold centerall_pcls bg_c_pcls bright_pcls bbottom_pcls bleft_pcls'>DIAMOND DETAILS</div>
                                <div className='bbottom_pcls'>
                                    {
                                        diamondArr?.map((e, i) => {
                                            return (
                                                <div className='w-100 d-flex align-items-center bright_pcls bleft_pcls ' key={i}>
                                                    <div className='w-50 start_center_pcls pdl_pcls fw-bold ps-2'>{e?.ShapeName + " " + e?.QualityName + " " + e?.Colorname}</div>
                                                    <div className='w-50 end_pcls pdr_pcls pe-2'>{e?.Pcs} / {e?.Wt?.toFixed(3)} cts</div>
                                                </div>
                                            )
                                        })
                                    }
                                </div>
                            </div>
                        )}
                        <div className='col4_s_pcls'>
                            <div className='fw-bold centerall_pcls bg_c_pcls bright_pcls bbottom_pcls bleft_pcls'>REMARK</div>
                            <div className='p-1 bright_pcls bbottom_pcls bleft_pcls' dangerouslySetInnerHTML={{ __html: result?.header?.PrintRemark }}></div>
                        </div>

                        {!diaFlag && (
                            <div className='col2_s_pcls'>
                                <div className='fw-bold centerall_pcls bg_c_pcls bright_pcls bleft_pcls'></div>
                                <div className='p-1 bright_pcls bbottom_pcls bleft_pcls' style={{ border: "none" }}></div>
                            </div>
                        )}


                        <div className='col5_s_pcls d-flex justify-content-center align-items-end bbottom_pcls bleft_pcls bright_pcls'>Created By</div>
                        <div className='col6_s_pcls d-flex justify-content-center align-items-end bbottom_pcls bleft_pcls bright_pcls'>Checked By</div>
                    </div>

                    {/* ===== Hidden Excel export table (not visible, not printed) ===== */}
                    <div className="d-none">
                        <ReactHTMLTableToExcel
                            id="packinglists-xls-button"
                            className="d-none"
                            table="packinglists-table-to-xls"
                            filename={`PackingListS_${result?.header?.InvoiceNo}_${Date.now()}`}
                            sheet="tablexls"
                            buttonText="Download as XLS"
                        />
                        {renderExcelTable()}
                    </div>
                </div>
            </div> : <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto"> {msg} </p>}
        </>
    )
}

export default PackingListS;