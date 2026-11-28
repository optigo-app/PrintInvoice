import React, { useEffect, useState } from 'react';
import style from "../../assets/css/prints/PackingList4.module.css";
import Loader from "../../components/Loader";
import {
    apiCall,
    checkMsg,
    handleImageError,
    handlePrint,
    isObjectEmpty,
    NumberWithCommas,
    otherAmountDetail,
    mergeMetals,
    mergeFindings, mergeFindingsIntoPrimaryMetal
} from "../../GlobalFunctions";
import { taxGenrator } from "./../../GlobalFunctions";
import { OrganizeDataPrint } from "../../GlobalFunctions/OrganizeDataPrint";
import { cloneDeep, findIndex } from 'lodash';
import ReactHTMLTableToExcel from "react-html-table-to-excel";

const NB = "\u00A0";
const Stack = ({ lines, field }) =>
    lines.length === 0 ? NB : lines.map((l, k) => (
        <div key={k}>{l[field] === undefined || l[field] === null || l[field] === "" || l[field] === false ? NB : l[field]}</div>
    ));
const PackingList4 = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [headerData, setHeaderData] = useState({});
    const [msg, setMsg] = useState("");
    const [data, setData] = useState([]);
    const [loader, setLoader] = useState(true);
    const [json2Data, setJson2Data] = useState([]);
    const [total, setTotal] = useState({
        netWt: 0,
        metalAmount: 0
    })
    const [isImageWorking, setIsImageWorking] = useState(true);
    const handleImageErrors = () => {
        setIsImageWorking(false);
    };
    const handleExcelExport = () => {
        const btn = document.getElementById("packinglist4-xls-button");
        if (btn) btn.click();
    };
    const loadData = (data) => {
        setHeaderData(data?.BillPrint_Json[0]);
        setJson2Data(data?.BillPrint_Json2);
        let datas = OrganizeDataPrint(data?.BillPrint_Json[0], data?.BillPrint_Json1, data?.BillPrint_Json2);
        let resultArr = [];
        let netWts = 0;
        let metalAmountss = 0;
        datas?.resultArray?.forEach((e, i) => {
            let obj = cloneDeep(e);
            let netWtss = 0;
            let metalAmounts = 0;
            let discountElements = [];
            if (e?.IsCriteriabasedAmount === 1) {
                if (e?.IsDiamondAmount === 1) {
                    discountElements?.push({ label: 'Diamond' })
                }
                if (e?.IsStoneAmount === 1) {
                    discountElements?.push({ label: 'Stone' })
                } if (e?.IsMetalAmount === 1) {
                    discountElements?.push({ label: 'Metal' })
                } if (e?.IsLabourAmount === 1) {
                    discountElements?.push({ label: 'Labour' })
                } if (e?.IsSolitaireAmount === 1) {
                    discountElements?.push({ label: 'Solitaire' })
                } if (e?.IsMiscAmount === 1) {
                    discountElements?.push({ label: 'Misc' })
                }
            }
            let miscLength = e?.misc?.reduce((acc, cObj) => cObj?.IsHSCOE !== 0 ? acc + 1 : acc, 0);
            if (e?.metal?.length <= 1) {
                netWts += e?.NetWt + e?.LossWt;
                netWtss += e?.NetWt + e?.LossWt;
                if (e?.metal?.length === 1) {
                    metalAmounts += e?.metal[0]?.Amount;
                    metalAmountss += e?.metal[0]?.Amount;
                }
            } else {
                let findMetal = e?.metal?.findIndex((ele, ind) => ele?.IsPrimaryMetal === 1);
                if (findMetal !== -1) {
                    netWts += e?.metal[findMetal]?.Wt;
                    netWtss += e?.metal[findMetal]?.Wt;
                    metalAmounts += e?.metal[findMetal]?.Amount;
                    metalAmountss += e?.metal[findMetal]?.Amount;
                }
            }
            obj.netWtss = netWtss;
            obj.miscLength = miscLength
            obj.metalAmounts = metalAmounts;
            obj.discountElements = discountElements;
            resultArr?.push(obj);
        });
        datas.resultArray = resultArr;
        setTotal({ ...total, netWt: netWts, metalAmount: metalAmountss });
        setData(datas);
    }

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
                    // setMsg(data?.Message);
                    const err = checkMsg(data?.Message);
                    console.log(data?.Message);
                    setMsg(err);
                }
            } catch (error) {
                console.error(error);
            }
        };
        sendData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const discountCriteria = [
        { key: 'DiamondDiscount', isAmountKey: 'IsDiamondDiscInAmount', label: 'Diamond', disAmount: "DiamondDiscountAmount" },
        { key: 'MetalDiscount', isAmountKey: 'IsMetalDiscInAmount', label: 'Metal', disAmount: "MetalDiscountAmount" },
        { key: 'StoneDiscount', isAmountKey: 'IsStoneDiscInAmount', label: 'Colorstone', disAmount: "StoneDiscountAmount" },
        { key: 'LabourDiscount', isAmountKey: 'IsLabourDiscInAmount', label: 'Labour', disAmount: "LabourDiscountAmount" },
        { key: 'SolitaireDiscount', isAmountKey: 'IsSolitaireDiscInAmount', label: 'Solitaire', disAmount: "SolitaireDiscountAmount1" },
        { key: 'MiscDiscount', isAmountKey: 'IsMiscDiscInAmount', label: 'Misc', disAmount: "MiscDiscountAmount" },
    ];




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


    console.log("TCL: data", data)
    const renderExcelTable = () => {
        const B = "1px solid #000";
        const bgH = { backgroundColor: "#E8E8E8" };
        const bgT = { backgroundColor: "#F5F5F5" };
        const cB = { border: B, verticalAlign: "top" };
        const R = { textAlign: "right" };
        const C = { textAlign: "center" };
        const W = { wordBreak: "break-word", overflowWrap: "break-word" };
        const BD = { fontWeight: "bold" };
        const th = { ...cB, ...bgH, ...C, ...BD };
        const tb = { ...cB, ...bgT, ...R, ...BD };
        const g = { ...cB, ...bgT };
        const N = 23; // Sr, Jewelcode, Diamond 6, Metal 5, Stone 5, Labour 2, Other 2, Amount 1
        const ex = headerData?.CurrencyExchRate;
        const mt = data?.mainTotal;
        const pos = (v, f) => (v > 0 ? f(v) : NB);

        const grand = (mt?.total_amount / ex) +
            data?.allTaxes?.reduce((acc, c) => acc + +c?.amount, 0) + headerData?.AddLess / ex;

        return (
            <table id="packinglist4-table-to-xls" style={{ borderCollapse: "collapse" }}>
                <tbody>
                    <tr>
                        <td colSpan={N} style={{ textAlign: "center", verticalAlign: "middle" }} height={80}>
                            {isImageWorking && headerData?.PrintLogo !== "" && <img src={headerData?.PrintLogo} alt="" onError={handleImageErrors} width={115} height={80} />}
                        </td>
                    </tr>
                    <tr><td colSpan={N} style={{ ...C, ...BD }}>{headerData?.CompanyAddress} {headerData?.CompanyAddress2} {headerData?.CompanyCity}-{headerData?.CompanyPinCode}</td></tr>
                    <tr><td colSpan={N} style={{ ...C, ...BD, fontSize: "16px", ...bgH }}>{headerData?.PrintHeadLabel || NB}</td></tr>
                    <tr><td colSpan={N} style={{ ...C, ...BD }} dangerouslySetInnerHTML={{ __html: headerData?.PrintRemark || NB }} /></tr>
                    <tr><td colSpan={N}>{NB}</td></tr>
                    <tr>
                        <td colSpan={N - 6} style={BD}>Party : {headerData?.customerfirmname}</td>
                        <td colSpan={3} style={R}>Invoice No :</td>
                        <td colSpan={3} style={BD}>{headerData?.InvoiceNo}</td>
                    </tr>
                    <tr>
                        <td colSpan={N - 6}>{NB}</td>
                        <td colSpan={3} style={R}>Date :</td>
                        <td colSpan={3} style={BD}>{headerData?.EntryDate}</td>
                    </tr>
                    <tr><td colSpan={N}>{NB}</td></tr>

                    {/* head */}
                    <tr>
                        <th rowSpan={2} style={th}>Sr. No.</th>
                        <th rowSpan={2} width={150} style={th}>Jewelcode</th>
                        <th colSpan={6} style={th}>Diamond</th>
                        <th colSpan={5} style={th}>Metal</th>
                        <th colSpan={5} style={th}>Stone</th>
                        <th colSpan={2} style={th}>Labour</th>
                        <th colSpan={2} style={th}>Other</th>
                        <th rowSpan={2} style={th}>Amount</th>
                    </tr>
                    <tr>
                        {["Shape", "Size", "Pcs", "Wt", "Rate", "Amount"].map((x) => <th key={`d${x}`} style={th}>{x}</th>)}
                        {["Kt", "Gr Wt", "N+L", "Rate", "Amount"].map((x) => <th key={`m${x}`} style={th}>{x}</th>)}
                        {["Shape", "Pcs", "Wt", "Rate", "Amount"].map((x) => <th key={`s${x}`} style={th}>{x}</th>)}
                        <th style={th}>Rate</th><th style={th}>Amount</th>
                        <th style={th}>Code</th><th style={th}>Amount</th>
                    </tr>

                    {/* rows */}
                    {data?.resultArray?.map((e, i) => {
                        const discountDisplay = discountCriteria
                            .filter(({ key }) => e?.[key] > 0)
                            .map(({ key, isAmountKey, label }) => {
                                const val = Number(e[key]).toFixed(e[isAmountKey] === 1 ? 3 : 2);
                                return e[isAmountKey] === 0 ? `${val}% @${label} Amount ` : `${val} @${label} Amount`;
                            }).join(', ');

                        const mM = mergeMetals(e?.metal);
                        const mF = mergeFindings(e?.finding);
                        const { findings: fF, metals: fM } = mergeFindingsIntoPrimaryMetal(mF, mM);

                        const dia = (e?.diamonds || []).map((el) => ({
                            sh: el?.ShapeName, sz: el?.SizeName, p: NumberWithCommas(el?.Pcs, 0), w: NumberWithCommas(el?.Wt, 3),
                            r: NumberWithCommas(el?.Rate, 2), a: NumberWithCommas(el?.Amount / ex, 2),
                        }));
                        const met = [];
                        fM?.forEach((el) => met.push({
                            k: `${el?.ShapeName} ${el?.QualityName}`,
                            g: el?.IsPrimaryMetal === 1 ? NumberWithCommas(e?.grosswt, 3) : "",
                            n: el?.IsPrimaryMetal === 1 ? NumberWithCommas(el?.Weight  , 3) : NumberWithCommas(el?.Weight, 3),
                            r: NumberWithCommas(el?.Rate, 2), a: NumberWithCommas(el?.Amount / ex, 2),
                        }));
                        fF?.forEach((el) => met.push({
                            k: e?.GroupJob !== '' ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName,
                            g: "", n: NumberWithCommas(el?.Weight, 3), r: NumberWithCommas(el?.Rate, 2), a: NumberWithCommas(el?.Amount / ex, 2),
                        }));
                        const st = (e?.colorstone || []).map((el) => ({
                            sh: el?.ShapeName, p: NumberWithCommas(el?.Pcs, 0), w: NumberWithCommas(el?.Wt, 3),
                            r: NumberWithCommas(el?.Rate, 2), a: NumberWithCommas(el?.Amount / ex, 2),
                        }));
                        const oth = [];
                        e?.misc?.forEach((el) => {
                            if (el?.IsHSCOE !== 0 && el?.Amount !== 0) oth.push({ c: el?.ShapeName, a: NumberWithCommas(el?.Amount / ex, 2) });
                        });
                        e?.other_details?.forEach((el, ind) => {
                            if (ind <= 2) oth.push({ c: el?.label, a: NumberWithCommas(+el?.value, 2) });
                        });
                        if (e?.TotalDiamondHandling !== 0) oth.push({ c: "Handling", a: NumberWithCommas(e?.TotalDiamondHandling, 2) });
                        if (e?.miscLength === 0 && e?.MiscAmount !== 0) oth.push({ c: "Other", a: NumberWithCommas(e?.MiscAmount / ex, 2) });

                        const labAmt = NumberWithCommas((e?.MakingAmount + e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) / ex, 2);
                        const price = NumberWithCommas(e?.UnitCost / ex, 2);
                        const hasDisc = e?.DiscountAmt !== 0;
                        const rs = hasDisc ? 3 : 2;

                        return (
                            <React.Fragment key={i}>
                                <tr>
                                    <td rowSpan={rs} style={{ ...cB, ...C }}>{i + 1}</td>
                                    <td rowSpan={rs} style={{ ...cB, ...W }}>
                                        <div>{e?.designno}</div>
                                        <div style={C}><img src={e?.DesignImage} alt="" width="80" height="80" onError={handleImageError} /></div>
                                        {e?.HUID !== "" && <div style={C}>HUID-{e?.HUID}</div>}
                                    </td>
                                    <td style={{ ...cB, ...W }}><Stack lines={dia} field="sh" /></td>
                                    <td style={{ ...cB, ...C }}><Stack lines={dia} field="sz" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={dia} field="p" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={dia} field="w" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={dia} field="r" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={dia} field="a" /></td>

                                    <td style={{ ...cB, ...W }}>
                                        <Stack lines={met} field="k" />
                                        {e?.JobRemark !== "" && <><div>Remark:</div><div style={BD}>{e?.JobRemark}</div></>}
                                    </td>
                                    <td style={{ ...cB, ...R }}><Stack lines={met} field="g" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={met} field="n" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={met} field="r" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={met} field="a" /></td>

                                    <td style={{ ...cB, ...W }}><Stack lines={st} field="sh" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={st} field="p" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={st} field="w" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={st} field="r" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={st} field="a" /></td>

                                    <td style={{ ...cB, ...R }}>{NumberWithCommas(e?.MaKingCharge_Unit, 2)}</td>
                                    <td style={{ ...cB, ...R }}>{labAmt}</td>

                                    <td style={{ ...cB, ...W }}><Stack lines={oth} field="c" /></td>
                                    <td style={{ ...cB, ...R }}><Stack lines={oth} field="a" /></td>

                                    <td style={{ ...cB, ...R, ...BD }}>{price}</td>
                                </tr>
                                <tr>
                                    <td style={g}>{NB}</td><td style={g}>{NB}</td>
                                    <td style={tb}>{pos(e?.totals?.diamonds?.Pcs, (v) => NumberWithCommas(v, 0))}</td>
                                    <td style={tb}>{pos(e?.totals?.diamonds?.Wt, (v) => NumberWithCommas(v, 3))}</td>
                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{pos(e?.totals?.diamonds?.Amount, (v) => NumberWithCommas(v / ex, 2))}</td>

                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{pos(e?.grosswt, (v) => NumberWithCommas(v, 3))}</td>
                                    <td style={tb}>{NumberWithCommas(e?.totals?.metal?.Weight + e?.totals?.finding?.Wt , 3)}</td>
                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{NumberWithCommas((e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) / ex, 2)}</td>

                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{pos(e?.totals?.colorstone?.Pcs, (v) => NumberWithCommas(v, 0))}</td>
                                    <td style={tb}>{pos(e?.totals?.colorstone?.Wt, (v) => NumberWithCommas(v, 3))}</td>
                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{pos(e?.totals?.colorstone?.Amount, (v) => NumberWithCommas(v / ex, 2))}</td>

                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{labAmt}</td>

                                    <td style={g}>{NB}</td>
                                    <td style={tb}>{pos(e?.OtherCharges + e?.TotalDiamondHandling + e?.MiscAmount, (v) => NumberWithCommas(v / ex, 2))}</td>

                                    <td style={tb}>{e?.TotalAmount > 0 ? price : NB}</td>
                                </tr>
                                {hasDisc && (
                                    <tr>
                                        <td colSpan={16} style={g}>{NB}</td>
                                        <td colSpan={3} style={{ ...tb }}>Discount {discountDisplay || `${NumberWithCommas(e?.Discount, 2)} @ Total Amount`}</td>
                                        <td style={tb}>{NumberWithCommas(e?.DiscountAmt / ex, 2)}</td>
                                        <td style={tb}>{NumberWithCommas(e?.TotalAmount / ex, 2)}</td>
                                    </tr>
                                )}
                            </React.Fragment>
                        );
                    })}

                    {/* main total */}
                    <tr>
                        <td style={g}>{NB}</td>
                        <td style={{ ...g, ...C, ...BD }}>Total</td>
                        <td style={g}>{NB}</td><td style={g}>{NB}</td>
                        <td style={tb}>{pos(mt?.diamonds?.Pcs, (v) => NumberWithCommas(v, 0))}</td>
                        <td style={tb}>{pos(mt?.diamonds?.Wt, (v) => NumberWithCommas(v, 3))}</td>
                        <td style={g}>{NB}</td>
                        <td style={tb}>{pos(mt?.diamonds?.Amount, (v) => NumberWithCommas(v / ex, 2))}</td>

                        <td style={g}>{NB}</td>
                        <td style={tb}>{pos(mt?.grosswt, (v) => NumberWithCommas(v, 3))}</td>
                        <td style={tb}>{NumberWithCommas(mt?.metal?.Weight + mt?.finding?.Wt  , 3)}</td>
                        <td style={g}>{NB}</td>
                        <td style={tb}>{NumberWithCommas((mt?.metal?.Amount + mt?.finding?.Amount) / ex, 2)}</td>

                        <td style={g}>{NB}</td>
                        <td style={tb}>{pos(mt?.colorstone?.Pcs, (v) => NumberWithCommas(v, 0))}</td>
                        <td style={tb}>{pos(mt?.colorstone?.Wt, (v) => NumberWithCommas(v, 3))}</td>
                        <td style={g}>{NB}</td>
                        <td style={tb}>{pos(mt?.colorstone?.Amount, (v) => NumberWithCommas(v / ex, 2))}</td>

                        <td style={g}>{NB}</td>
                        <td style={tb}>
                            {pos(mt?.total_Making_Amount + mt?.totalMiscAmount + mt?.diamonds?.SettingAmount + mt?.colorstone?.SettingAmount,
                                () => NumberWithCommas((mt?.total_Making_Amount + mt?.diamonds?.SettingAmount + mt?.colorstone?.SettingAmount) / ex, 2))}
                        </td>

                        <td style={g}>{NB}</td>
                        <td style={tb}>{pos(mt?.total_otherCharge_Diamond_Handling, (v) => NumberWithCommas(v / ex, 2))}</td>

                        <td style={tb}>{pos(mt?.total_amount, (v) => NumberWithCommas(v / ex, 2))}</td>
                    </tr>

                    {/* taxes */}
                    {[
                        ...(mt?.total_discount_amount > 0 ? [["Total Discount", NumberWithCommas(mt?.total_discount_amount / ex, 2)]] : []),
                        ...(data?.allTaxes || []).map((t) => [`${t?.name} @ ${t?.per}`, NumberWithCommas(+t?.amount, 2)]),
                        ...(headerData?.AddLess !== 0 ? [[headerData?.AddLess > 0 ? "Add" : "Less", NumberWithCommas(headerData?.AddLess / ex, 2)]] : []),
                    ].map((r, k) => (
                        <tr key={`t${k}`}>
                            <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
                            <td colSpan={3} style={R}>{r[0]}</td>
                            <td style={{ ...R, borderRight: B }}>{r[1]}</td>
                        </tr>
                    ))}
                    <tr>
                        <td colSpan={N - 4} style={{ borderLeft: B, borderBottom: B }}>{NB}</td>
                        <td colSpan={3} style={{ ...R, ...BD, borderBottom: B }}>Grand Total</td>
                        <td style={{ ...R, ...BD, borderRight: B, borderBottom: B }}>{NumberWithCommas(grand, 2)}</td>
                    </tr>
                </tbody>
            </table>
        );
    };

    return (
        <>
            {loader ? (
                <Loader />
            ) : (
                <>
                    {msg === "" ? (
                        <>
                            <div className={`pad_60_allPrint container max_width_container ${style?.pad_top} ${style?.pkgList4} px-1`}>
                                {/* print button */}
                                <div className={`position-absolute ${style?.print_sec_sum4}`}>
                                    <div className={`d-flex justify-content-end align-items-center  w-100`}>
                                        <div className={`form-check ${style?.font_14}`}>
                                            <input type="button" className={`btn_white blue mt-0`} value="Print" onClick={(e) => handlePrint(e)} />
                                        </div>
                                        <div className="ps-2">
                                            <button type="button" className={`btn btn-success px-3 py-1 ${style?.font_14}`} onClick={handleExcelExport}>
                                                Excel
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                {/* company details */}
                                <div className={`text-center ${style?.font_12}`} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                                    {/* <img src={headerData?.PrintLogo} alt="" className='imgWidth' style={{ maxWidth: "115px" }} /> */}
                                    {isImageWorking && (headerData?.PrintLogo !== "" &&
                                        <img src={headerData?.PrintLogo} alt=""
                                            className='imgWidth' style={{ maxWidth: "115px" }}
                                            onError={handleImageErrors} />)}
                                    <p className="fw-medium fw-bold">{headerData?.CompanyAddress} {headerData?.CompanyAddress2} {headerData?.CompanyCity}-{headerData?.CompanyPinCode}</p>
                                    <p className=" fw-bold" style={{ fontSize: "18px" }}>{headerData?.PrintHeadLabel}</p>
                                    <p className="fw-medium fw-bold" style={{ fontSize: "11px" }} dangerouslySetInnerHTML={{ __html: headerData?.PrintRemark }}></p>
                                </div>
                                <div className={`d-flex justify-content-between`} >
                                    <div className={`${style?.font_14}`}>
                                        <p><span className="fw-bold">Party : </span> {headerData?.customerfirmname}</p>
                                    </div>
                                    <div className={`${style?.font_12}`} >
                                        <div className="d-flex">
                                            <p className=" text-end pe-3" style={{ width: "85px", minWidth: "max-content" }}>Invoice No :	</p>
                                            <p className=" fw-bold" style={{ width: "85px", minWidth: "max-content" }}>{" "}{headerData?.InvoiceNo}</p>
                                        </div>
                                        <div className="d-flex">
                                            <p className=" text-end pe-3" style={{ width: "85px", minWidth: "max-content" }}>Date :	</p>
                                            <p className=" fw-bold" style={{ width: "85px", minWidth: "max-content" }}>{" "}{headerData?.EntryDate}</p>
                                        </div>
                                    </div>
                                </div>
                                {/* table header */}
                                <table className='w-100'>
                                    <thead>
                                        <tr>
                                            <td>
                                                <div className={`border-start border-end border-top border-black mb-1 overflow-hidden ${style?.rowWisePad} ${style?.word_break}`}>
                                                    <div className={`d-flex border-bottom lightGrey ${style?.font_1_12}`}>
                                                        <div className={`border-end ${style?.srNo} d-flex justify-content-center align-items-center`}><p className='fw-semibold text-center' style={{ wordBreak: "normal" }}>Sr. No.</p></div>
                                                        <div className={`border-end ${style?.jewelcode} d-flex justify-content-center align-items-center`}><p className='fw-semibold text-center'>Jewelcode</p></div>
                                                        <div className={`border-end ${style?.diamond}`}>
                                                            <p className='fw-semibold text-center border-bottom'>Diamond</p>
                                                            <div className="d-flex">
                                                                <div className={`border-end col-2`}><p className="fw-semibold text-center">Shape</p></div>
                                                                <div className={`border-end col-2`}><p className="fw-semibold text-center">Size</p></div>
                                                                <div className={`border-end col-2`}><p className="fw-semibold text-center">Pcs</p></div>
                                                                <div className={`border-end col-2`}><p className="fw-semibold text-center">Wt</p></div>
                                                                <div className={`border-end col-2`}><p className="fw-semibold text-center">Rate</p></div>
                                                                <div className={`col-2`}><p className="fw-semibold text-center">Amount</p></div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.metal}`}>
                                                            <p className='fw-semibold text-center border-bottom'>Metal</p>
                                                            <div className="d-flex">
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Kt</p></div>
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Gr Wt</p></div>
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>N+L</p></div>
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Rate</p></div>
                                                                <div className={`${style?.w_20}`}><p className='fw-semibold text-center'>Amount</p></div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.stone}`}>
                                                            <p className='fw-semibold text-center border-bottom'>Stone</p>
                                                            <div className="d-flex">
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Shape</p></div>
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Pcs</p></div>
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Wt</p></div>
                                                                <div className={`border-end ${style?.w_20}`}><p className='fw-semibold text-center'>Rate</p></div>
                                                                <div className={`${style?.w_20}`}><p className='fw-semibold text-center'>Amount</p></div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.labour}`}>
                                                            <p className='fw-semibold text-center border-bottom'>Labour</p>
                                                            <div className="d-flex">
                                                                <div className='border-end col-6'><p className="fw-semibold text-center">Rate</p></div>
                                                                <div className='col-6'><p className="fw-semibold text-center">Amount</p></div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.other}`}>
                                                            <p className='fw-semibold text-center border-bottom'>Other</p>
                                                            <div className="d-flex">
                                                                <div className='border-end col-6'> <p className="fw-semibold text-center">Code</p> </div>
                                                                <div className='col-6'> <p className="fw-semibold text-center">Amount</p></div>
                                                            </div>
                                                        </div>
                                                        <div className={`${style?.amount} d-flex justify-content-center align-items-center`}><p className='fw-semibold text-center'>Amount</p></div>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {/* table data */}
                                        {data?.resultArray?.map((e, i) => {
                                            const discountDisplay = discountCriteria
                                                .filter(({ key }) => e?.[key] > 0)
                                                .map(({ key, isAmountKey, label, disAmount }) => {
                                                    const num = Number(e[key]);
                                                    const am = Number(e[disAmount])
                                                    const decimals = e[isAmountKey] === 1 ? 3 : 2;
                                                    const val = num.toFixed(decimals);
                                                    return e[isAmountKey] === 0 ? `${val}% @${label} Amount ` : `${val} @${label} Amount`;
                                                })
                                                .join(', ');

                                            const mergedMetals = mergeMetals(e?.metal);
                                            const mergedFindings = mergeFindings(e?.finding);

                                            const { findings: finalFindings, metals: finalMetals } =
                                                mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);
                                            const totalMetals = finalMetals?.length || 0;
                                            const totalFindings = finalFindings?.length || 0;

                                            return <tr key={i}>
                                                <td className=''>
                                                    <div className='border-top'>
                                                        <div className={`border-start border-end border-black overflow-hidden ${style?.rowWisePad} ${style?.word_break} overflow-hidden`}>
                                                            <div className={`d-flex no_break ${style?.font_1_12}`} >
                                                                <div className={`border-end ${style?.srNo}`}><p className=' text-center'>{i + 1}</p></div>
                                                                <div className={`border-end ${style?.jewelcode}`}>
                                                                    <p className=''>{e?.designno}</p>
                                                                    <img src={e?.DesignImage} alt="" className='imgWidth2 d-block mx-auto' onError={handleImageError} />
                                                                </div>
                                                                <div className={`border-end ${style?.diamond}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <div>
                                                                                    {e?.diamonds?.map((ele, ind) => {
                                                                                        return <p className="" key={ind}>{ele?.ShapeName}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <div>
                                                                                    {e?.diamonds?.map((ele, ind) => {
                                                                                        return <p className="text-center" key={ind}>{ele?.SizeName}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <div>
                                                                                    {e?.diamonds?.map((ele, ind) => {
                                                                                        return <p className="text-end" key={ind}>{NumberWithCommas(ele?.Pcs, 0)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <div>
                                                                                    {e?.diamonds?.map((ele, ind) => {
                                                                                        return <p className="text-end" key={ind}>{NumberWithCommas(ele?.Wt, 3)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <div>
                                                                                    {e?.diamonds?.map((ele, ind) => {
                                                                                        return <p className="text-end" key={ind}>{NumberWithCommas(ele?.Rate, 2)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <div>
                                                                                    {e?.diamonds?.map((ele, ind) => {
                                                                                        return <p className="text-end" key={ind}>{NumberWithCommas(ele?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`border-end ${style?.metal}`}>
                                                                    {finalMetals?.map((ele, ind) => {
                                                                        const isAbsoluteLast = (totalFindings === 0) && (ind === totalMetals - 1);

                                                                        return (
                                                                            <div key={ind} className={`d-flex  ${finalFindings?.length == 0 && ind == finalMetals?.length - 1 ? "h-100" : ""} ${e?.JobRemark === "" ? " " : "border-bottom"}`}>

                                                                                {/* Col 1 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p>{ele?.ShapeName} {ele?.QualityName}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 2 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{ele?.IsPrimaryMetal === 1 ? NumberWithCommas(e?.grosswt, 3) : ""}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 3 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{ele?.IsPrimaryMetal === 1 ? NumberWithCommas(ele?.Weight , 3) : NumberWithCommas(ele?.Weight, 3)}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 4 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{NumberWithCommas(ele?.Rate, 2)}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 5 */}
                                                                                <div className={`${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{NumberWithCommas(ele?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                            </div>
                                                                        );
                                                                    })}

                                                                    {finalFindings?.map((ele, ind) => {
                                                                        const isAbsoluteLast = ind === totalFindings - 1;

                                                                        return (
                                                                            <div key={ind} className={`d-flex ${e?.JobRemark === "" ? " " : "border-bottom"} ${isAbsoluteLast ? "h-100" : ""}`}>

                                                                                {/* Col 1 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p>{e?.GroupJob !== '' ? "FINDING ACCESSORIES" : ele?.FindingTypename + " " + ele?.QualityName}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 2 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end"></p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 3 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{NumberWithCommas(ele?.Weight, 3)}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 4 */}
                                                                                <div className={`border-end ${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{NumberWithCommas(ele?.Rate, 2)}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                                {/* Col 5 */}
                                                                                <div className={`${style?.w_20}`}>
                                                                                    <div className={`d-flex flex-column justify-content-between ${isAbsoluteLast ? "h-100" : ""}`}>
                                                                                        <div>
                                                                                            <p className="text-end">{NumberWithCommas(ele?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                </div>

                                                                            </div>
                                                                        );
                                                                    })}
                                                                    {e?.JobRemark !== "" && <div className="">
                                                                        <p>Remark:</p>
                                                                        <p className='fw-bold'>{e?.JobRemark}</p>
                                                                    </div>}
                                                                </div>
                                                                <div className={`border-end ${style?.stone}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    {e?.colorstone?.map((ele, ind) => {
                                                                                        return <p className='' key={ind}>{ele?.ShapeName}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    {e?.colorstone?.map((ele, ind) => {
                                                                                        return <p className='text-end' key={ind}>{NumberWithCommas(ele?.Pcs, 0)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    {e?.colorstone?.map((ele, ind) => {
                                                                                        return <p className='text-end' key={ind}>{NumberWithCommas(ele?.Wt, 3)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    {e?.colorstone?.map((ele, ind) => {
                                                                                        return <p className='text-end' key={ind}>{NumberWithCommas(ele?.Rate, 2)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    {e?.colorstone?.map((ele, ind) => {
                                                                                        return <p className='text-end' key={ind}>{NumberWithCommas(ele?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                                    })}
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                    </div>
                                                                </div>
                                                                <div className={`border-end ${style?.labour}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`border-end col-6`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    <p className='text-end'>{NumberWithCommas(e?.MaKingCharge_Unit, 2)}</p>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`col-6`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div>
                                                                                    <p className='text-end'>{NumberWithCommas((e?.MakingAmount + e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) / headerData?.CurrencyExchRate, 2)}</p>
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`border-end ${style?.other}`}>
                                                                    {
                                                                        e?.misc?.map((ele, ind) => {
                                                                            return (ele?.IsHSCOE !== 0 && ele?.Amount !== 0) && <div key={ind} className='d-flex justify-content-between'>
                                                                                <p className='col-8'>{ele?.ShapeName}</p>
                                                                                <p className="text-end col-4">{NumberWithCommas(ele?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                            </div>
                                                                        })
                                                                    }
                                                                    {
                                                                        e?.other_details?.map((ele, ind) => {
                                                                            return ind <= 2 && <div key={ind} className='d-flex justify-content-between'>
                                                                                <p className='col-8'>{ele?.label}</p>
                                                                                <p className="text-end col-4">{NumberWithCommas(+ele?.value, 2)}</p>
                                                                            </div>
                                                                        })
                                                                    }
                                                                    {e?.TotalDiamondHandling !== 0 && <div className='d-flex justify-content-between'>
                                                                        <p className='col-8'>Handling</p>
                                                                        <p className="text-end col-4">{NumberWithCommas(e?.TotalDiamondHandling, 2)}</p>
                                                                    </div>
                                                                    }

                                                                    {(e?.miscLength === 0 && e?.MiscAmount !== 0) && <div className='d-flex justify-content-between'>
                                                                        <p className='col-8'>Other</p>
                                                                        <p className="text-end col-4">{NumberWithCommas(e?.MiscAmount / headerData?.CurrencyExchRate, 2)}</p>
                                                                    </div>
                                                                    }

                                                                </div>
                                                                <div className={`${style?.amount}`}>
                                                                    <div className="d-flex flex-column justify-content-between h-100">
                                                                        <p className='text-end fw-semibold'>{NumberWithCommas(e?.UnitCost / headerData?.CurrencyExchRate, 2)}</p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className={`d-flex no_break ${style?.font_1_12}`} >
                                                                <div className={`border-end ${style?.srNo}`}></div>
                                                                <div className={`border-end ${style?.jewelcode}`}>
                                                                    {e?.HUID !== "" && <p className="text-center">HUID-{e?.HUID}</p>}
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.diamond}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`border-end col-2`}>
                                                                            <div>
                                                                                <p className={` fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}>{e?.totals?.diamonds?.Pcs > 0 && NumberWithCommas(e?.totals?.diamonds?.Pcs, 0)}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}>{e?.totals?.diamonds?.Wt > 0 && NumberWithCommas(e?.totals?.diamonds?.Wt, 3)}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}>{e?.totals?.diamonds?.Amount > 0 && NumberWithCommas(e?.totals?.diamonds?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.metal}`}>
                                                                    <div className={`d-flex h-100`}>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div><p className={`fw-semibold text-end`}>{e?.grosswt > 0 && NumberWithCommas(e?.grosswt, 3)}</p></div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}> {NumberWithCommas((e?.totals?.metal?.Weight + e?.totals?.finding?.Wt  ), 3)}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}>{NumberWithCommas((e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) / headerData?.CurrencyExchRate, 2)}</p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.stone}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}>{e?.totals?.colorstone?.Pcs > 0 && NumberWithCommas(e?.totals?.colorstone?.Pcs, 0)}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}>{e?.totals?.colorstone?.Wt > 0 && NumberWithCommas(e?.totals?.colorstone?.Wt, 3)}</p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`border-end ${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}>{e?.totals?.colorstone?.Amount > 0 && NumberWithCommas(e?.totals?.colorstone?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                            </div>
                                                                        </div>

                                                                    </div>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.labour}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`border-end col-6`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`col-6`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}>{NumberWithCommas((e?.MakingAmount + e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) / headerData?.CurrencyExchRate, 2)}</p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.other}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className="col-6">
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className="col-6">
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}>{(e?.OtherCharges + e?.TotalDiamondHandling + e?.MiscAmount) > 0 && NumberWithCommas((e?.OtherCharges + e?.TotalDiamondHandling + e?.MiscAmount) / headerData?.CurrencyExchRate, 2)}</p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`lightGrey border-top ${style?.amount}`}>
                                                                    <div className="d-flex flex-column justify-content-between h-100">
                                                                        <p className=' text-end fw-semibold'>{e?.TotalAmount > 0 && NumberWithCommas(e?.UnitCost / headerData?.CurrencyExchRate, 2)}</p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            {e?.DiscountAmt !== 0 && <div className={`d-flex no_break ${style?.font_1_12}`} >
                                                                <div className={`border-end border-top ${style?.srNo}`}></div>
                                                                <div className={`border-end border-top ${style?.jewelcode}`}>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.diamond}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={` col-2`}>
                                                                            <div>
                                                                                <p className={` fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={` col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={` col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={` col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={` col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`col-2`}>
                                                                            <div className="d-flex flex-column h-100 justify-content-between">
                                                                                <p className={` text-end fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.metal}`}>
                                                                    <div className="d-flex h-100">
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <div><p className={`fw-semibold text-end`}></p></div>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                        <div className={`${style?.w_20}`}>
                                                                            <div className="d-flex flex-column justify-content-between h-100">
                                                                                <p className={`fw-semibold text-end`}></p>
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.discountAmt}`}>
                                                                    <p className="fw-bold text-end">    Discount {discountDisplay || `${NumberWithCommas(e?.Discount, 2)} @ Total Amount`}	</p>
                                                                </div>
                                                                <div className={`lightGrey border-end border-top ${style?.discountAmtnumber}`}><p className='fw-bold text-end'>{NumberWithCommas(e?.DiscountAmt / headerData?.CurrencyExchRate, 2)}</p></div>
                                                                <div className={`lightGrey border-top ${style?.amount}`}>
                                                                    <div className="d-flex flex-column justify-content-between h-100">
                                                                        <p className=' text-end fw-semibold'>{NumberWithCommas(e?.TotalAmount / headerData?.CurrencyExchRate, 2)}</p>
                                                                    </div>
                                                                </div>
                                                            </div>}
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        })
                                        }
                                        <tr>
                                            <td>
                                                {/* table total */}
                                                <div className={`border-start border-end border-black ${style?.rowWisePad} ${style?.word_break}`}>
                                                    <div className={`d-flex  border-bottom no_break lightGrey border-top ${style?.font_1_12}`}>
                                                        <div className={`border-end ${style?.srNo}`}><p className=' text-center min_height_13'></p></div>
                                                        <div className={`border-end ${style?.jewelcode} d-flex align-items-center justify-content-center`}>
                                                            <p className=' fw-semibold text-center'>Total</p>
                                                        </div>
                                                        <div className={`border-end ${style?.diamond}`}>
                                                            <div className="d-flex h-100">
                                                                <div className={`border-end col-2`}>
                                                                    <p className="lightGrey fw-semibold min_height_13"></p>
                                                                </div>
                                                                <div className={`border-end col-2`}>
                                                                    <p className="lightGrey fw-semibold min_height_13"></p>
                                                                </div>
                                                                <div className={`border-end col-2 d-flex align-items-center justify-content-end`}>
                                                                    <p className="lightGrey  text-end fw-semibold min_height_13">{data?.mainTotal?.diamonds?.Pcs > 0 && NumberWithCommas(data?.mainTotal?.diamonds?.Pcs, 0)}</p>
                                                                </div>
                                                                <div className={`border-end col-2 d-flex align-items-center justify-content-end`}>
                                                                    <p className="lightGrey  text-end fw-semibold min_height_13">{data?.mainTotal?.diamonds?.Wt > 0 && NumberWithCommas(data?.mainTotal?.diamonds?.Wt, 3)}</p>
                                                                </div>
                                                                <div className={`border-end col-2`}>
                                                                    <p className="lightGrey  text-end fw-semibold min_height_13"></p>
                                                                </div>
                                                                <div className={`col-2 d-flex align-items-center justify-content-end`}>
                                                                    <p className="lightGrey  text-end fw-semibold min_height_13">{data?.mainTotal?.diamonds?.Amount > 0 && NumberWithCommas(data?.mainTotal?.diamonds?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.metal}`}>
                                                            <div className="d-flex h-100">
                                                                <div className={`border-end ${style?.w_20}`}>
                                                                    <p className="  fw-semibold min_height_13"></p>
                                                                </div>
                                                                <div className={`border-end ${style?.w_20} d-flex align-items-center justify-content-end`}>
                                                                    <p className='  fw-semibold text-end min_height_13'>{data?.mainTotal?.grosswt > 0 && NumberWithCommas(data?.mainTotal?.grosswt, 3)}</p>
                                                                </div>
                                                                <div className={`border-end ${style?.w_20} d-flex align-items-center justify-content-end`}>
                                                                    {/* <p className='  fw-semibold text-end min_height_13'>{total?.netWt > 0 && NumberWithCommas(total?.netWt, 3)}</p> */}
                                                                    <p className='  fw-semibold text-end min_height_13'>{NumberWithCommas(data?.mainTotal?.metal?.Weight + data?.mainTotal?.finding?.Wt , 3)}</p>
                                                                </div>
                                                                <div className={`border-end ${style?.w_20}`}>
                                                                    <p className='  fw-semibold text-end min_height_13'></p>
                                                                </div>
                                                                <div className={`${style?.w_20} d-flex align-items-center justify-content-end`}>
                                                                    {/* <p className='  fw-semibold text-end min_height_13'>{total?.metalAmount > 0 && NumberWithCommas(total?.metalAmount / headerData?.CurrencyExchRate, 2)}</p> */}
                                                                    <p className='  fw-semibold text-end min_height_13'>{NumberWithCommas((data?.mainTotal?.metal?.Amount + data?.mainTotal?.finding?.Amount) / headerData?.CurrencyExchRate, 2)}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.stone}`}>
                                                            <div className="d-flex h-100">
                                                                <div className={`border-end ${style?.w_20}`}>
                                                                    <p className="  fw-semibold min_height_13"></p>
                                                                </div>
                                                                <div className={`border-end ${style?.w_20} d-flex align-items-center justify-content-end`}>
                                                                    <p className="  fw-semibold text-end min_height_13">{data?.mainTotal?.colorstone?.Pcs > 0 && NumberWithCommas(data?.mainTotal?.colorstone?.Pcs, 0)}</p>
                                                                </div>
                                                                <div className={`border-end ${style?.w_20} d-flex align-items-center justify-content-end`}>
                                                                    <p className="  fw-semibold text-end min_height_13">{data?.mainTotal?.colorstone?.Wt > 0 && NumberWithCommas(data?.mainTotal?.colorstone?.Wt, 3)}</p>
                                                                </div>
                                                                <div className={`border-end ${style?.w_20} d-flex align-items-center justify-content-center`}>
                                                                    <p className="  fw-semibold text-end min_height_13"></p>
                                                                </div>
                                                                <div className={`${style?.w_20} d-flex align-items-center justify-content-end`}>
                                                                    <p className="  fw-semibold text-end min_height_13">{data?.mainTotal?.colorstone?.Amount > 0 && NumberWithCommas(data?.mainTotal?.colorstone?.Amount / headerData?.CurrencyExchRate, 2)}</p>
                                                                </div>

                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.labour}`}>
                                                            <div className="d-flex h-100">
                                                                <div className={`border-end col-6`}>
                                                                    <p className="  fw-semibold text-end min_height_13"></p>
                                                                </div>
                                                                <div className={`col-6 d-flex align-items-center justify-content-end`}>
                                                                    <p className="  fw-semibold text-end min_height_13">{(data?.mainTotal?.total_Making_Amount + data?.mainTotal?.totalMiscAmount + data?.mainTotal?.diamonds?.SettingAmount + data?.mainTotal?.colorstone?.SettingAmount) > 0 && NumberWithCommas((data?.mainTotal?.total_Making_Amount + data?.mainTotal?.diamonds?.SettingAmount + data?.mainTotal?.colorstone?.SettingAmount) / headerData?.CurrencyExchRate, 2)}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className={`border-end ${style?.other}`}>
                                                            <div className="d-flex h-100">
                                                                <div className="col-6">
                                                                    <p className="  fw-semibold text-end min_height_13"></p>
                                                                </div>
                                                                <div className="col-6 d-flex align-items-center justify-content-end">
                                                                    <p className="  fw-semibold text-end min_height_13">{data?.mainTotal?.total_otherCharge_Diamond_Handling > 0 && NumberWithCommas(data?.mainTotal?.total_otherCharge_Diamond_Handling / headerData?.CurrencyExchRate, 2)}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className={`${style?.amount}`}>
                                                            <div className="d-flex h-100 d-flex align-items-center justify-content-end">
                                                                <p className=' text-end fw-semibold'>{data?.mainTotal?.total_amount > 0 && NumberWithCommas(data?.mainTotal?.total_amount / headerData?.CurrencyExchRate, 2)}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                        <tr>
                                            <td>
                                                {/* taxes */}
                                                <div className={`d-flex border-start border-end border-bottom border-black no_break ${style?.font_1_12} ${style?.rowWisePad} ${style?.word_break}`}>
                                                    <div className={`${style?.taxes}`}>
                                                        {data?.mainTotal?.total_discount_amount > 0 && <p className="text-end">Total Discount </p>}
                                                        {data?.allTaxes?.map((e, i) => {
                                                            return <p className="text-end" key={i}>{e?.name} @ {e?.per} </p>
                                                        })}
                                                        {headerData?.AddLess !== 0 && <p className='text-end'>{headerData?.AddLess > 0 ? "Add" : "Less"}</p>}
                                                        <p className="text-end">Grand Total	</p>
                                                    </div>
                                                    <div className={`${style?.amount}`}>
                                                        {data?.mainTotal?.total_discount_amount > 0 && <p className="text-end">{NumberWithCommas(data?.mainTotal?.total_discount_amount / headerData?.CurrencyExchRate, 2)} </p>}
                                                        {data?.allTaxes?.map((e, i) => {
                                                            return <p className="text-end" key={i}>{NumberWithCommas(+e?.amount, 2)} </p>
                                                        })}
                                                        {headerData?.AddLess !== 0 && <p className='text-end'>{NumberWithCommas(headerData?.AddLess / headerData?.CurrencyExchRate, 2)}</p>}
                                                        <p className="text-end">{NumberWithCommas((data?.mainTotal?.total_amount / headerData?.CurrencyExchRate) + data?.allTaxes?.reduce((acc, cObj) => acc + +cObj?.amount, 0) + headerData?.AddLess / headerData?.CurrencyExchRate, 2)}</p>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                                <div className="d-none">
  <ReactHTMLTableToExcel
    id="packinglist4-xls-button"
    className="d-none"
    table="packinglist4-table-to-xls"
    filename={`PackingList4_${headerData?.InvoiceNo}_${Date.now()}`}
    sheet="tablexls"
    buttonText="Download as XLS"
  />
  {renderExcelTable()}
</div>
                            </div>
                        </>
                    ) : (
                        <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
                            {msg}
                        </p>
                    )}
                </>
            )}
        </>
    );
}

export default PackingList4
