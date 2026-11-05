//http://nzen/R50B3/RBIP/?printname=EvoDesignPrint3&cust_id=1799&appuserid=admin@orail.co.in&YearCode=e3tuemVufX17ezIwfX17e29yYWlsMjV9fXt7b3JhaWwyNX19&report_api_url=http://newnextjs.web/api/report&spno=9&report_sv=0&version=R50B3&ifid=WIPPrint&pid=
import queryString from "query-string";
import React, { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import "../../assets/css/bagprint/EvoDesignPrint3.css";

import Loader from "../../components/Loader";
import { GetEvoData } from "../../GlobalFunctions/GetEvoData";
import { GetUniquejob } from "../../GlobalFunctions/GetUniqueJob";

import { organizeData } from "../../GlobalFunctions/OrganizeBagPrintData";
import { GetChunkData } from "../../GlobalFunctions/GetChunkData";
import { checkArr, checkInstruction } from "../../GlobalFunctions";
import BarcodeStickerGen from './BarcodeStickerGen';
import BarcodeGenratorStcok from "../../components/BarcodeGenratorStcok";
import { borderTop } from "@mui/system";
import {
    formatAmount,
    handleImageError,
    handlePrint,
    NumberWithCommas
} from "../../GlobalFunctions";

// StoneTypeId -> array key + total key
const STONE_MAP = {
    1: { list: "diamond", total: "totalDiamond" },
    2: { list: "colorstone", total: "totalColorstone" },
    3: { list: "misc", total: "totalMisc" },
    4: { list: "metal", total: "totalMetal" },
    5: { list: "finding", total: "totalFinding" },
    6: { list: "labour", total: "totalLabour" },
    7: { list: "other", total: "totalOther" },
};

const round = (n, d = 3) => Number((+n || 0).toFixed(d));

// sum Pcs, Wt, Amount of an array
const getTotal = (arr) => ({
    Pcs: arr.reduce((s, x) => s + (Number(x.Pcs) || 0), 0),
    Wt: round(arr.reduce((s, x) => s + (Number(x.Wt) || 0), 0)),
    Amount: round(arr.reduce((s, x) => s + (Number(x.Amount) || 0), 0), 2),
});

export default function EvoDesignPrint3({ queries, headers }) {

    // all data lives in one state object -> set once, so UI renders only once with complete data
    const [allData, setAllData] = useState({
        data: [],
        headerData: {},
        materialData: [],
        ResultData: [],
        grandTotal: {},
    });

    const location = useLocation();
    const queryParams = queryString.parse(location.search);
    const resultString = GetUniquejob(queryParams?.str_srjobno);
    const [imgFlag, setImgFlag] = useState(true);
    const [withPcs, setWithPcs] = useState(true);
    const [withRate, setWithRate] = useState(true);
    const [headerflag, setHeaderflag] = useState(true);
    const [isImageWorking, setIsImageWorking] = useState(true);

    // single function: fetch + organize + totals, returns everything at a time
    const loadData = async () => {
        try {
            const body = {
                "con": "{\"id\":\"\",\"mode\":\"EvoDesignPrint3\",\"appuserid\":\"" + queries?.appuserid + "\",\"FormName\":\"EvoDesignPrint3\",\"version\":\"" + queries?.version + "\"}",
                "p": "{\"cust_id\":\"" + queries?.cust_id + "\",\"PrintFor\":\"" + queries?.PrintFor + "\",\"OrderDate\":\"" + queries?.OrderDate + "\"}",
                "f": "EvoDesignPrint3"
            };

            const allDatas = await GetEvoData(queries, body);

            const data = allDatas?.Data?.rd1 || [];
            const headerData = allDatas?.Data?.rd?.[0] || {};
            const materialData = allDatas?.Data?.rd2 || [];

            // Group materialData by StockBarcode once
            const materialByBarcode = materialData.reduce((acc, m) => {
                (acc[m.StockBarcode] ||= []).push(m);
                return acc;
            }, {});

            // attach material arrays + totals to each item
            const ResultData = data.map((item) => {
                const result = {
                    ...item,
                    diamond: [],
                    colorstone: [],
                    misc: [],
                    metal: [],
                    finding: [],
                    labour: [],
                    other: [],
                };

                (materialByBarcode[item.JobNo] || []).forEach((m) => {
                    const key = STONE_MAP[m.StoneTypeId]?.list;
                    if (key) result[key].push(m);
                });

                Object.values(STONE_MAP).forEach(({ list, total }) => {
                    result[total] = getTotal(result[list]);
                });

                return result;
            });

            // grand totals
            const grandTotal = {};

            Object.values(STONE_MAP).forEach(({ total }) => {
                grandTotal[total] = getTotal(ResultData.map((item) => item[total]));
            });

            grandTotal.overall = getTotal(Object.values(grandTotal));

            grandTotal.TotalAmount = round(
                ResultData.reduce((s, item) => s + (Number(item.TotalAmount) || 0), 0),
                2
            );
            grandTotal.GrossWt = round(
                ResultData.reduce((s, item) => s + (Number(item.GrossWt) || 0), 0)
            );
            grandTotal.NetWt = round(
                ResultData.reduce((s, item) => s + (Number(item.NetWt) || 0), 0)
            );

            // ONE state update with everything ready
            setAllData({ data, headerData, materialData, ResultData, grandTotal });
        } catch (error) {
            console.log(error);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // read values from state (same names as before, so JSX stays untouched)
    const { data, headerData, materialData, ResultData, grandTotal } = allData;

    const handleImgShow = () => {
        if (imgFlag) setImgFlag(false);
        else {
            setImgFlag(true);
        }
    };

    const handleWithRate = () => {
        if (withRate) setWithRate(false);
        else {
            setWithRate(true);
        }
    };

    const handleWithPcs = () => {
        if (withPcs) setWithPcs(false);
        else {
            setWithPcs(true);
        }
    };

    const handleHeaderShow = () => {
        if (headerflag) setHeaderflag(false);
        else {
            setHeaderflag(true);
        }
    };

    const handleImageErrors = () => {
        setIsImageWorking(false);
    };

    const MetalData = Object.values(
        materialData
            .filter(item => item.StoneTypeId === 4 || item.StoneTypeId === 5)
            .reduce((acc, item) => {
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


    console.log("TCL:MetalData ", MetalData)


    return (
        <>

            <div style={{ marginBottom: "2rem" }}>
                {data?.length === 0 ? (
                    <Loader />
                ) : (
                    <>
                        <div className="containerdp3">
                            {/* print pop up and img show */}
                            <div className="d-flex justify-content-end align-items-center user-select-none printHide_dp3">

                                <div className="mb-3">
                                    <button
                                        className="btn_white blue py-1"
                                        onClick={(e) => handlePrint(e)}
                                    >
                                        Print
                                    </button>
                                </div>
                            </div>



                            <>
                                <div>
                                    <div className="headlabeldp3 fw-bold">
                                        JEWELLERY INVOICE
                                    </div>
                                    {/* Company Details */}
                                    {
                                        headerflag && (
                                            <div className="d-flex align-items-center pb-2 border-bottom recordDetailPrint1" style={{ marginBottom: "10px" }}>
                                                <div className="col-6 headerfontsize" style={{ lineHeight: "0.9" }}>
                                                    <h2 className="fw-bold detailPrint1L_font_16 pb-1">{headerData?.CompanyFullName}</h2>
                                                    {headerData?.CompanyAddress !== "" && (<p className="lhDetailPrint1 pb-1">{headerData?.CompanyAddress}</p>)}
                                                    {headerData?.CompanyAddress2 !== "" && (<p className="lhDetailPrint1 pb-1">{headerData?.CompanyAddress2}</p>)}
                                                    <p className="lhDetailPrint1 pb-1">
                                                        {headerData?.CompanyCity !== "" && `${headerData?.CompanyCity}`}{headerData?.CompanyPinCode !== "" && `-${headerData?.CompanyPinCode},`}
                                                        {headerData?.CompanyState !== "" && `${headerData?.CompanyState}`}{headerData?.CompanyCountry !== "" && `${(headerData?.CompanyCountry)}`}
                                                    </p>
                                                    {headerData?.CompanyTellNo !== "" && (<p className="lhDetailPrint1 pb-1">T {headerData?.CompanyTellNo}</p>)}
                                                    <p className="lhDetailPrint1 pb-1">
                                                        {headerData?.CompanyEmail} {headerData?.CompanyWebsite !== "" && `| ${headerData?.CompanyWebsite}`}
                                                    </p>
                                                    <p className="lhDetailPrint1 pb-1">
                                                        {[
                                                            headerData?.Company_VAT_GST_No,
                                                            headerData?.Company_CST_STATE_No &&
                                                            `${headerData?.Company_CST_STATE || ""}${headerData?.Company_CST_STATE ? "-" : ""
                                                            }${headerData?.Company_CST_STATE_No}`,
                                                            headerData?.Company_PanNo && `PAN-${headerData?.Company_PanNo}`,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(" | ")}
                                                    </p>
                                                </div>
                                                <div className="col-6">
                                                    {isImageWorking && (headerData?.PrintLogo !== "" &&
                                                        <img src={headerData?.PrintLogo} alt=""
                                                            className='w-25 h-auto ms-auto d-block object-fit-contain'
                                                            onError={handleImageErrors} height={120} width={150} />)}
                                                </div>
                                            </div>
                                        )
                                    }
                                    <div className="d-flex justify-content-between align-items-center fs_dp3">
                                        <div className="w-25">
                                            <div className="ps-2">To,</div>
                                            <div className="fw-bold ps-2 fs14_dp3">
                                                {headerData?.CustName}
                                            </div>
                                        </div>
                                        <div className="w-25">

                                            <div className="d-flex w-100">
                                                <div className="w-50 end_dp3">
                                                    Date&nbsp;&nbsp;&nbsp;:
                                                </div>
                                                <div className="fw-bold w-50 start_dp3">
                                                    {headerData?.PrintDate}
                                                </div>
                                            </div>



                                        </div>
                                    </div>
                                </div> {/* Changed from <div/> to </div> */}
                            </>

                            {/* table */}
                            <div>
                                {/* table head */}
                                <div className="d-flex theaddp3 fw-bold fs_dp3 border-black border-top border-bottom-secondary header_dp3">
                                    <div className="col1_dp3 border-secondary border-end center_dp3">
                                        Sr
                                    </div>
                                    <div className="col2_dp3 border-secondary border-end center_dp3">
                                        Design
                                    </div>
                                    <div className="col3_dp3 border-secondary border-end" style={{ width: "16.5%" }}>
                                        <div className="w-100 center_dp3 h-50">Diamond</div>
                                        <div className="d-flex w-100 border-secondary border-top h-50">
                                            <div className="center_dp3 col_w_dp3 border-secondary border-end">
                                                {withPcs == true ? "Pcs" : "Code"}
                                            </div>
                                            <div className="center_dp3 col_w_dp3 border-secondary border-end">
                                                Wt
                                            </div>
                                            <div className="center_dp3 col_w_dp3">Amount</div>
                                        </div>
                                    </div>
                                    <div className="col4_dp3 border-secondary border-end" style={{ width: "27%" }}>
                                        <div className="center_dp3 h-50 w-100">Metal</div>
                                        <div className="d-flex h-50 w-100 border-secondary border-top">
                                            <div
                                                className="center_dp3 border-secondary border-end"
                                                style={{
                                                    width: withRate ? "20%" : "25%",
                                                }}
                                            >
                                                Quality
                                            </div>
                                            <div
                                                className="center_dp3 border-secondary border-end"
                                                style={{
                                                    width: withRate ? "17%" : "25%",
                                                }}
                                            >
                                                M+D
                                            </div>
                                            <div
                                                className="center_dp3 border-secondary border-end"
                                                style={{
                                                    width: withRate ? "15%" : "25%",
                                                }}
                                            >N+L

                                            </div>
                                            {withRate && (
                                                <div
                                                    className="center_dp3 border-secondary border-end"
                                                    style={{
                                                        width: "25%",
                                                    }}
                                                >
                                                    Rate
                                                </div>
                                            )}
                                            <div
                                                className="center_dp3"
                                                style={{
                                                    width: "25%",
                                                }}
                                            >
                                                Amount
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col5_dp3 border-secondary border-end">
                                        <div className="w-100 center_dp3 h-50">Stone</div>
                                        <div className="d-flex w-100 border-secondary border-top h-50">
                                            <div className="center_dp3 col_w_dp3 border-secondary border-end">
                                                {withPcs == true ? "Pcs" : "Code"}
                                            </div>
                                            <div className="center_dp3 col_w_dp3 border-secondary border-end">
                                                Wt
                                            </div>
                                            <div className="center_dp3 col_w_dp3">Amount</div>
                                        </div>
                                    </div>
                                    <div className="col6_dp3 border-secondary border-end center_dp3 spbrWord lneHigt" style={{ textAlign: 'center' }}>
                                        Other Amount
                                    </div>
                                    <div className="col7_dp3 border-secondary border-end">
                                        <div className="h-50 center_dp3 w-100">Labour</div>
                                        <div className="d-flex w-100 border-secondary border-top h-50">
                                            <div className="w-100 border-secondary border-end center_dp3">
                                                Rate
                                            </div>
                                            <div className="w-100 center_dp3">Amount</div>
                                        </div>
                                    </div>
                                    <div className="col8_dp3 center_dp3">Total Amount</div>
                                </div>
                                {/* table body */}
                                <div>
                                    {ResultData?.map((e, i) => {

                                        return (
                                            <div className="fs_dp3 " key={i}>
                                                <div className="d-flex border-black border-start border-end border-bottom-secondary w-100 dp3_pgia">
                                                    <div className="col1_dp3 border-secondary border-end center_top_dp3">
                                                        {i + 1}
                                                    </div>
                                                    <div className="col2_dp3 border-secondary border-end">
                                                        <div className="d-flex justify-content-between align-items-start">
                                                            <div>{e?.DesignNo}</div>
                                                            <div>{e?.JobNo}</div>
                                                        </div>
                                                        {imgFlag ? (
                                                            <div className="center_dp3">
                                                                <img
                                                                    src={e?.DesignImage}
                                                                    alt="#designimg"
                                                                    onError={(e) => handleImageError(e)}
                                                                    className="designimg_dp3 m-3 p-1"
                                                                />
                                                            </div>
                                                        ) : (
                                                            ""
                                                        )}

                                                    </div>
                                                    <div className="col3_dp3 border-secondary border-end" style={{ width: "16.5%" }}>
                                                        {withPcs == true ? (
                                                            <div>
                                                                <div className="d-flex">
                                                                    <div className="col_w_dp3 start_dp3">
                                                                        {e?.totalDiamond?.Pcs === 0
                                                                            ? ""
                                                                            : e?.totalDiamond?.Pcs}
                                                                    </div>
                                                                    <div className="col_w_dp3 end_dp3">
                                                                        {e?.totalDiamond?.Wt?.toFixed(3) ===
                                                                            "0.000"
                                                                            ? ""
                                                                            : e?.totalDiamond?.Wt?.toFixed(3)}
                                                                    </div>
                                                                    <div className="col_w_dp3 end_dp3 fw-bold">
                                                                        {e?.totalDiamond?.Amount?.toFixed(2)}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div>
                                                                {e?.diamond?.map((el, ind) => {
                                                                    return (
                                                                        <div className="d-flex" key={ind}>
                                                                            <div className="col_w_dp3 start_dp3">
                                                                                {el?.StoneTypeName}
                                                                            </div>
                                                                            <div className="col_w_dp3 end_dp3">
                                                                                {el?.Wt?.toFixed(3)}
                                                                            </div>
                                                                            <div className="col_w_dp3 end_dp3 fw-bold">
                                                                                {el?.Amount?.toFixed(2)}
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="col4_dp3 border-secondary border-end" style={{ width: "27%" }}>
                                                        <div>
                                                            {e?.metal?.map((el, ind) => {
                                                                return (
                                                                    <div key={ind}>

                                                                        <div className="d-flex border-secondary">
                                                                            <div
                                                                                className="start_dp3"
                                                                                style={{
                                                                                    wordBreak: "break-word",
                                                                                    lineHeight: "11px",
                                                                                    width: withRate ? "20%" : "25%",
                                                                                }}
                                                                            >
                                                                                {el?.StoneTypeName}
                                                                            </div>
                                                                            {/* <div className="w-25 end_dp3">{e?.grosswt?.toFixed(3)}</div> */}
                                                                            <div
                                                                                className="end_dp3"
                                                                                style={{
                                                                                    width: withRate ? "15%" : "25%",
                                                                                }}
                                                                            >

                                                                                {
                                                                                    (el?.Wt + (e?.totalDiamond?.Wt / 5))?.toFixed(2)
                                                                                }
                                                                            </div>
                                                                            {/* <div className="w-25 end_dp3">{(e?.NetWt + e?.LossWt)?.toFixed(3)}</div> */}
                                                                            {/* <div className="w-25 end_dp3">{(e?.NetWt + e?.LossWt)?.toFixed(3)}</div> */}
                                                                            <div
                                                                                style={{
                                                                                    width: withRate ? "15%" : "25%",
                                                                                }}
                                                                                className=" end_dp3"
                                                                            >
                                                                                {NumberWithCommas(el?.Wt, 3)}
                                                                            </div>
                                                                            {withRate && (
                                                                                <div
                                                                                    className=" end_dp3"
                                                                                    style={{
                                                                                        width: "25%",
                                                                                    }}
                                                                                >
                                                                                    {formatAmount(el?.Rate)}
                                                                                </div>
                                                                            )}
                                                                            <div
                                                                                className="end_dp3 fw-bold"
                                                                                style={{
                                                                                    width: "25%",
                                                                                }}
                                                                            >
                                                                                {formatAmount(el?.Amount, 2)}
                                                                            </div>
                                                                        </div>

                                                                    </div>
                                                                );
                                                            })}

                                                            {e?.finding?.map((data, ind) => {
                                                                return (
                                                                    <div key={ind}>

                                                                        <div className="d-flex border-secondary">
                                                                            <div
                                                                                className="start_dp3"
                                                                                style={{
                                                                                    wordBreak: "break-word",
                                                                                    lineHeight: "11px",
                                                                                    width: withRate ? "20%" : "25%",
                                                                                }}
                                                                            >
                                                                                {data?.StoneTypeName}
                                                                            </div>

                                                                            <div
                                                                                className="end_dp3"
                                                                                style={{
                                                                                    width: withRate ? "15%" : "25%",
                                                                                }}
                                                                            >

                                                                            </div>

                                                                            <div
                                                                                style={{
                                                                                    width: withRate ? "15%" : "25%",
                                                                                }}
                                                                                className=" end_dp3"
                                                                            >
                                                                                {data?.Wt?.toFixed(3)}
                                                                            </div>
                                                                            {withRate && (
                                                                                <div
                                                                                    className=" end_dp3"
                                                                                    style={{
                                                                                        width: "25%",
                                                                                    }}
                                                                                >
                                                                                    {e?.GroupJob !== ''
                                                                                        ? e?.metal
                                                                                            ?.filter((m) => m?.IsPrimaryMetal === 1)[0]
                                                                                            ?.Rate?.toFixed(2)
                                                                                        : data?.Rate?.toFixed(2)
                                                                                    }
                                                                                </div>
                                                                            )}
                                                                            <div
                                                                                className="end_dp3 fw-bold"
                                                                                style={{
                                                                                    width: "25%",
                                                                                }}
                                                                            > {formatAmount(data?.Amount, 2)}

                                                                            </div>
                                                                        </div>

                                                                    </div>
                                                                );
                                                            })}
                                                            {/* {e?.JobRemark === "" ? (
                                                                ""
                                                            ) : (
                                                                <div className="p-1">
                                                                    <b>Remarks :</b> <br />
                                                                    {e?.JobRemark}
                                                                </div>
                                                            )} */}
                                                        </div>
                                                    </div>
                                                    <div className="col5_dp3 border-secondary border-end">
                                                        <div>
                                                            <div className="d-flex">
                                                                <div className="col_w_dp3 start_dp3" style={{ justifyContent: "flex-end" }}>
                                                                    {withPcs == true
                                                                        ? e?.totalColorstone?.Pcs === 0
                                                                            ? ""
                                                                            : e?.totalColorstone?.Pcs
                                                                        : e?.totalColorstone?.Amount === 0.0 &&
                                                                            e?.totalColorstone?.Wt?.toFixed(
                                                                                3
                                                                            ) === "0.000"
                                                                            ? ""
                                                                            : "COLORSTONE"}
                                                                </div>
                                                                <div className="col_w_dp3 end_dp3">
                                                                    {e?.totalColorstone?.Wt?.toFixed(3) ===
                                                                        "0.000"
                                                                        ? ""
                                                                        : e?.totalColorstone?.Wt?.toFixed(3)}
                                                                </div>
                                                                <div className="col_w_dp3 end_dp3 fw-bold">
                                                                    {formatAmount(e?.totalColorstone?.Amount, 2)}

                                                                </div>
                                                            </div>

                                                        </div>
                                                    </div>
                                                    <div className="col6_dp3 border-secondary border-end end_top_dp3">
                                                        {e?.totalOther?.Amount > 0 ? formatAmount(e?.totalOther?.Amount, 2) + " " : ""}

                                                    </div>
                                                    <div className="col7_dp3 border-secondary border-end">
                                                        <div className="d-flex">
                                                            <div className="w-50 d-flex justify-content-center align-items-center">
                                                                {e?.totalLabour?.Amount > 0 ? formatAmount(e?.totalLabour?.Amount, 2) + " " : ""}
                                                            </div>
                                                            {/* <div className="w-50 end_top_dp3">{formatAmount(e?.totals?.makingAmount_settingAmount)}</div></div> */}
                                                            <div className="w-50 end_top_dp3">
                                                                {e?.totalLabour?.Amount > 0 ? formatAmount(e?.totalLabour?.Amount, 2) + " " : ""}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="col8_dp3 end_top_dp3 fw-bold">
                                                        {formatAmount(e?.TotalAmount, 2)}
                                                    </div>
                                                </div>
                                                {/* table row wise total */}
                                                <div className="d-flex border-black border-start border-end border-bottom-secondary w-100 bgc_dp3 fw-bold">
                                                    <div className="col1_dp3 border-secondary border-end center_top_dp3"></div>
                                                    <div className="col2_dp3 border-secondary border-end">
                                                        <div className="fw-bold center_dp3">
                                                            {e?.GrossWt?.toFixed(3)} gm Gross
                                                        </div>
                                                    </div>
                                                    <div className="col3_dp3 border-secondary border-end" style={{ width: "16.5%" }}>
                                                        {withPcs == true ? (
                                                            <div>
                                                                <div className="d-flex">
                                                                    <div className="col_w_dp3 start_dp3">
                                                                        {e?.totalDiamond?.Pcs === 0
                                                                            ? ""
                                                                            : e?.totalDiamond?.Pcs}
                                                                    </div>
                                                                    <div className="col_w_dp3 end_dp3">
                                                                        {e?.totalDiamond?.Wt?.toFixed(3) ===
                                                                            "0.000"
                                                                            ? "0.000"
                                                                            : e?.totalDiamond?.Wt?.toFixed(3)}
                                                                    </div>
                                                                    <div className="col_w_dp3 end_dp3 fw-bold">
                                                                        {formatAmount(e?.totalDiamond?.Amount, 2)}

                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div>
                                                                <div className="d-flex">
                                                                    <div className="col_w_dp3 start_dp3"></div>
                                                                    <div className="col_w_dp3 end_dp3">
                                                                        {e?.totalDiamond?.Wt?.toFixed(3) ===
                                                                            "0.000"
                                                                            ? "0.000"
                                                                            : e?.totalDiamond?.Wt?.toFixed(3)}
                                                                    </div>
                                                                    <div className="col_w_dp3 end_dp3 fw-bold">
                                                                        {formatAmount(e?.totalDiamond?.Amount, 2)}

                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="col4_dp3 border-secondary border-end" style={{ width: "27%" }}>
                                                        <div>
                                                            <div className="d-flex w-100">
                                                                <div
                                                                    className="end_dp3"
                                                                    style={{
                                                                        width: withRate ? "35%" : "50%",
                                                                    }}
                                                                >
                                                                    {(
                                                                        e?.totalDiamond?.Wt / 5 +
                                                                        e?.NetWt
                                                                    )?.toFixed(3)}
                                                                </div>
                                                                <div
                                                                    className="end_dp3"
                                                                    style={{
                                                                        width: withRate ? "15%" : "25%",
                                                                    }}
                                                                >
                                                                    {/* {(e?.totals?.metal?.IsPrimaryMetal + e?.LossWt)?.toFixed(
                                                          3
                                                        )} */}

                                                                    {NumberWithCommas((e?.totalMetal?.Wt + e?.totalFinding?.Wt), 3)}
                                                                </div>
                                                                <div
                                                                    className="end_dp3"
                                                                    style={{
                                                                        width: withRate ? "50%" : "25%",
                                                                    }}
                                                                >
                                                                    {formatAmount(e?.totalMetal?.Amount + e?.totalFinding?.Amount, 2)}

                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="col5_dp3 border-secondary border-end">
                                                        <div>
                                                            <div className="d-flex">
                                                                <div className="col_w_dp3 start_dp3" style={{ justifyContent: "flex-end" }}>
                                                                    {withPcs == true
                                                                        ? e?.totalColorstone?.Pcs === 0
                                                                            ? ""
                                                                            : e?.totalColorstone?.Pcs
                                                                        : ""}
                                                                </div>
                                                                <div className="col_w_dp3 end_dp3">
                                                                    {e?.totalColorstone?.Wt?.toFixed(3) ===
                                                                        "0.000"
                                                                        ? "0.000"
                                                                        : e?.totalColorstone?.Wt?.toFixed(3)}
                                                                </div>
                                                                <div className="col_w_dp3 end_dp3">
                                                                    {e?.totalColorstone?.Amount === 0.0
                                                                        ? "0.00"
                                                                        : formatAmount(
                                                                            e?.totalColorstone?.Amount
                                                                        )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="col6_dp3 border-secondary border-end end_top_dp3">
                                                        {formatAmount(e?.totalOther?.Amount, 2)}
                                                    </div>
                                                    <div className="col7_dp3 border-secondary border-end">
                                                        <div className="d-flex">
                                                            {/* <div className="w-50 end_top_dp3"></div> */}
                                                            {/* <div className="w-50 end_top_dp3">{e?.totals?.makingAmount_settingAmount === 0.00 ? '' : formatAmount(e?.totals?.makingAmount_settingAmount)}</div></div> */}
                                                            {/* <div className="w-50 end_top_dp3">{(e?.MakingAmount + e?.TotalCsSetcost + e?.TotalCsSetcost) === 0.00 ? '' : formatAmount((e?.MakingAmount + e?.TotalCsSetcost + e?.TotalCsSetcost))}</div></div> */}
                                                            <div className="w-100 end_top_dp3">
                                                                {formatAmount(e?.totalLabour?.Amount, 2)}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="col8_dp3 end_top_dp3">
                                                        {formatAmount(e?.TotalAmount, 2)}

                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                                {/* tax total */}
                                <div className="d-flex justify-content-end align-items-start border-black border-start border-end border-top-0 border-bottom-secondary fs_dp3 dp3_pgia">
                                    <div style={{ width: "20%" }}>

                                        {/* Bud Solved 17/01/26 showing total tax instead of showing each tax name with tax amount */}
                                        {Boolean(headerData?.TotalCGSTAmount) && (
                                            <div className="d-flex">
                                                <div className="w-50 end_top_dp3">CGST @ {headerData?.CGST}% </div>
                                                <div className="w-50 end_top_dp3">
                                                    {formatAmount(headerData?.TotalCGSTAmount, 2)}
                                                </div>
                                            </div>
                                        )}

                                        {Boolean(headerData?.TotalSGSTAmount) && (
                                            <div className="d-flex">
                                                <div className="w-50 end_top_dp3">SGST @ {headerData?.SGST}% </div>
                                                <div className="w-50 end_top_dp3">
                                                    {formatAmount(headerData?.TotalSGSTAmount, 2)}
                                                </div>
                                            </div>
                                        )}

                                        {Boolean(headerData?.TotalIGSTAmount) && (
                                            <div className="d-flex">
                                                <div className="w-50 end_top_dp3">IGST @ {headerData?.IGST}% </div>
                                                <div className="w-50 end_top_dp3">
                                                    {formatAmount(headerData?.TotalIGSTAmount, 2)}
                                                </div>
                                            </div>
                                        )}
                                        <div className="d-flex">
                                            <div className="w-50 end_top_dp3">Add/Less</div>
                                            <div className="w-50 end_top_dp3">
                                                {formatAmount(headerData?.AddLess, 2)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                {/* table total */}
                                <div className="d-flex border-black border-start border-end border-bottom w-100 fs_dp3 fw-bold bgc_dp3 dp3_pgia">
                                    <div className="col1_dp3 border-secondary border-end center_top_dp3"></div>
                                    <div className="col2_dp3 border-secondary border-end center_dp3 fw-bold">
                                        TOTAL
                                    </div>
                                    <div className="col3_dp3 border-secondary border-end" style={{ width: "16.5%" }}>
                                        <div>
                                            <div className="d-flex">
                                                <div className="col_w_dp3 start_dp3">
                                                </div>
                                                <div className="col_w_dp3 end_dp3">
                                                    {formatAmount(grandTotal?.totalDiamond?.Wt, 3)}
                                                </div>
                                                <div className="col_w_dp3 end_dp3">
                                                    {formatAmount(grandTotal?.totalDiamond?.Amount, 2)}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col4_dp3 border-secondary border-end" style={{ width: "27%" }}>
                                        <div>
                                            <div className="d-flex">
                                                <div className="w-25 start_dp3"></div>
                                                <div className="w-25 end_dp3">{formatAmount(grandTotal?.totalMetal?.Wt + (grandTotal?.totalDiamond?.Wt / 5), 3)} </div>
                                                {/* <div className="w-25 end_dp3">{result?.mainTotal?.netwt?.toFixed(3)}</div> */}
                                                <div className="w_23_dp3 end_dp3">
                                                    {formatAmount(grandTotal?.totalMetal?.Wt + grandTotal?.totalFinding?.Wt, 3)}

                                                </div>
                                                <div className="end_dp3" style={{ width: withRate ? "77%" : "27%" }}>
                                                    {formatAmount(grandTotal?.totalMetal?.Amount + grandTotal?.totalFinding?.Amount, 2)}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col5_dp3 border-secondary border-end">
                                        <div>
                                            <div className="d-flex">
                                                <div className="col_w_dp3 start_dp3">

                                                </div>
                                                <div className="col_w_dp3 end_dp3">
                                                    {formatAmount(grandTotal?.totalColorstone?.Wt, 3)}

                                                </div>
                                                <div className="col_w_dp3 end_dp3">
                                                    {formatAmount(grandTotal?.totalColorstone?.Amount, 2)}

                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col6_dp3 border-secondary border-end end_top_dp3">
                                        {formatAmount(grandTotal?.totalOther?.Amount, 2)}

                                    </div>
                                    {/* <div className="col6_dp3 border-secondary border-end end_top_dp3">{formatAmount((result?.mainTotal?.total_other_charges + result?.mainTotal?.total_diamondHandling))}</div> */}
                                    <div className="col7_dp3 border-secondary border-end">
                                        <div className="d-flex">
                                            {/* <div className="w-50 end_top_dp3"></div> */}
                                            <div className="w-100 end_top_dp3">
                                                {formatAmount(grandTotal?.totalLabour?.Amount, 2)}


                                            </div>
                                        </div>
                                    </div>
                                    <div className="col8_dp3 end_top_dp3">

                                        {formatAmount(grandTotal?.TotalAmount, 2)}

                                    </div>
                                </div>
                            </div>
                            {/* summary & footer */}
                            <div
                                className="d-flex justify-content-between align-items-start fs_dp3 dp3_pgia "
                                style={{ marginTop: "2px" }}
                            >
                                <div className="d-flex" style={{ width: "50%" }}>
                                    <div
                                        className="border-bottom border-secondary"
                                        style={{ width: "65%" }}
                                    >
                                        <div className="summary_dp3_head border-secondary border border-top fw-bold ">
                                            SUMMARY
                                        </div>
                                        <div className="d-flex w-100 ">
                                            <div className="w-50">
                                                {/* <div className="d-flex justify-content-between">
                                                <div className="border-secondary border-start pad_s_dp3 fw-bold ps-2">
                                                  GOLD IN 24KT
                                                </div>
                    
                                                <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                  {(
                                                    result?.mainTotal?.total_purenetwt -
                                                    notGoldMetalWtTotal
                                                  )?.toFixed(3)}{" "}
                                                  gm
                                                </div>
                                              </div> */}
                                                {
                                                    MetalData?.map((e, i) => {
                                                        return <div className="d-flex justify-content-between" key={i}>
                                                            <p className="border-secondary border-start pad_s_dp3 fw-bold ps-2">FINE {e?.ShapeName}</p>
                                                            <p className="border-secondary border-end pad_e_dp3 pe-2"> {NumberWithCommas(e?.TotalPureWt, 3)} gm </p>
                                                        </div>
                                                    })
                                                }


                                                <div className="d-flex justify-content-between">
                                                    <div className="border-secondary border-start pad_s_dp3 fw-bold ps-2">
                                                        GROSS WT
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {NumberWithCommas(grandTotal?.GrossWt, 3)}{" "}
                                                        gm
                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="border-secondary border-start pad_s_dp3 fw-bold ps-2">
                                                        G+D WT
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {NumberWithCommas(grandTotal?.totalMetal?.Wt + (grandTotal?.totalDiamond?.Wt / 5), 3)}{" "}
                                                        gm
                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="border-secondary border-start pad_s_dp3 fw-bold ps-2">
                                                        NET WT
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {NumberWithCommas(grandTotal?.NetWt, 3)}{" "}
                                                        gm
                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="border-secondary border-start pad_s_dp3 fw-bold ps-2">
                                                        DIAMOND WT
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {grandTotal?.totalDiamond?.Wt?.toFixed(3)}

                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="border-secondary border-start pad_s_dp3 fw-bold ps-2">
                                                        STONE WT
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {(grandTotal?.totalColorstone?.Wt)?.toFixed(3)}

                                                    </div>
                                                </div>
                                                <div className="summary_dp3_head border-secondary border border-start border-bottom-0"></div>
                                            </div>
                                            <div className="w-50">
                                                {/* <div className="d-flex justify-content-between">
                                                <div className="pad_s_dp3 fw-bold ps-2">GOLD</div>
                                                <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                  {formatAmount(
                                                    result?.mainTotal?.MetalAmount -
                                                    notGoldMetalTotal
                                                  )}
                                                </div>
                                              </div> */}

                                                {/* {MetShpWise?.map((e, i) => {
                                                return (
                                                  <div
                                                    className="d-flex justify-content-between"
                                                    key={i}
                                                  >
                                                    <div className="pad_s_dp3 fw-bold ps-2">
                                                      {e?.ShapeName}
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                      {formatAmount(e?.Amount)}
                                                    </div>
                                                  </div>
                                                );
                                              })} */}
                                                {MetalData?.map((e, i) => {
                                                    return (
                                                        <div key={i} className="d-flex justify-content-between">
                                                            <p className="pad_s_dp3 fw-bold ps-2">{e?.ShapeName}</p>
                                                            <p className="border-secondary border-end pad_e_dp3 pe-2">
                                                                {" "}
                                                                {NumberWithCommas(e?.TotalAmount, 2)}
                                                            </p>
                                                        </div>
                                                    )
                                                })}



                                                <div className="d-flex justify-content-between">
                                                    <div className="pad_s_dp3 fw-bold ps-2">
                                                        DIAMOND
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {grandTotal?.totalDiamond?.Amount?.toFixed(2)}

                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="pad_s_dp3 fw-bold ps-2">CST</div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {grandTotal?.totalColorstone?.Amount?.toFixed(2)}

                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="pad_s_dp3 fw-bold ps-2">MAKING</div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {grandTotal?.totalLabour?.Amount?.toFixed(2)}

                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="pad_s_dp3 fw-bold ps-2">OTHER</div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {grandTotal?.totalOther?.Amount?.toFixed(2)}

                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between">
                                                    <div className="pad_s_dp3 fw-bold ps-2">
                                                        ADD/LESS
                                                    </div>
                                                    <div className="border-secondary border-end pad_e_dp3 pe-2">
                                                        {headerData?.AddLess?.toFixed(2)}
                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between  border-secondary border border-bottom-0 border-start-0 bgc_dp3">
                                                    <div className="pad_s_dp3 fw-bold ps-2">TOTAL</div>
                                                    {/* <div className="pad_e_dp3 pe-2">{formatAmount(result?.finalAmount)}</div> */}
                                                    <div className="pad_e_dp3 pe-2">
                                                        {formatAmount(grandTotal?.TotalAmount, 2)}

                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div
                                        className="border-secondary"
                                        style={{ width: "35%" }}
                                    >


                                    </div>
                                </div>
                                <div
                                    className="check_dp3 border-secondary border border-bottom d-flex justify-content-center align-items-end border-top"
                                    style={{ width: "15%" }}
                                >
                                    Checked By
                                </div>
                            </div>
                            <div
                                className="text-secondary printHide_dp3"
                                style={{ fontSize: "14px" }}
                            >
                                ** THIS IS A COMPUTER GENERATED INVOICE AND KINDLY NOTIFY US
                                IMMEDIATELY IN CASE YOU FIND ANY DISCREPANCY IN THE DETAILS OF
                                TRANSACTIONS
                            </div>
                        </div>

                    </>
                )}
            </div>
        </>
    );
}