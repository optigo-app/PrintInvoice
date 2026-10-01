import React from 'react';
import { useEffect } from 'react';
import { useState } from 'react';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { apiCall, checkMsg, fixedValues, handleImageError, isObjectEmpty, NumberWithCommas } from '../../GlobalFunctions';
import Loader from '../../components/Loader';

// Merge metal + finding rows when ShapeName + QualityName + Rate are the same
const mergeMetalRows = (base = [], incoming = []) => {
    const result = base.map((m) => ({ ...m }));
    incoming.forEach((m) => {
        const idx = result.findIndex((r) => r.key === m.key);
        if (idx === -1) {
            result.push({ ...m });
        } else {
            const r = result[idx];
            r.pcs += m.pcs;
            r.amount += m.amount;
            r.grossWt += m.grossWt;
            r.netWt += m.netWt;
            r.otherWt += m.otherWt;
            r.isPrimary = r.isPrimary || m.isPrimary;
        }
    });
    return result;
};

const ExcelToJsonDownloads = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [loader, setLoader] = useState(true);
    const [msg, setMsg] = useState("");
    const [data, setData] = useState([]);
    const [header, setHeader] = useState({});
    const [total, setTotal] = useState({});
    const [isImageWorking, setIsImageWorking] = useState(true);
    const handleImageErrors = () => {
        setIsImageWorking(false);
    };

    const emptyRow = () => ({
        srNo: "",
        srJobNo: "",
        orderPoNumber: "",
        designNo: "",
        sencoDesignNo: "",
        image: "",
        category: "",
        size: "",
        MetalColor: "",
        MetalPurity: "",
        pcs: "",
        grossWt: "",
        NetWt: "",
        metalWtt: "",
        ktRate: "",
        goldAmount: "",
        seiveGroup: "",
        diaColorPcs: "",
        diaColorCts: "",
        diaColorRate: "",
        diamondColorStoneQuality: "",
        diaColorMiscAmount: "",
        labourrate: "",
        labourValue: "",
        totalLabour: "",
        totalHallMark: "",
        totalAmount: "",
        totalObjTital: false,
    });

    const loadData = (data) => {
        console.log("TCL: loadData ->data ", data)
        setHeader(data?.BillPrint_Json[0]);
        let blankedArr = [];
        let totalssObj = {
            ...emptyRow(),
            diaColorPcs: 0,
            diaColorCts: 0,
            diamondColorStoneQuality: "Total",
            diaColorMiscAmount: 0,
            totalHallMark: 0,
            totalAmount: 0,
            totalObjTital: true,
        }

        data?.BillPrint_Json1.forEach((e, i) => {
            let diamondsColorStonesMiscs = [];
            let metals = [];
            let miscHSCode1Amt = 0;

            data?.BillPrint_Json2.forEach((ele) => {
                if (ele?.StockBarcode === e?.SrJobno) {
                    const typeId = ele?.MasterManagement_DiamondStoneTypeid;

                    // 4 = METAL, 5 = FINDING
                    if (typeId === 4 || typeId === 5) {
                        const isPrimary = ele?.IsPrimaryMetal === 1;
                        const isFinding = typeId === 5;
                        const metalRow = {
                            key: `${ele?.ShapeName}|${ele?.QualityName}|${ele?.Rate}`,
                            colorName: ele?.Colorname,
                            quality: ele?.QualityName,
                            pcs: ele?.Pcs || 0,
                            rate: ele?.Rate,
                            amount: ele?.Amount || 0,
                            isPrimary: isPrimary,
                            // gross / net only for primary metal (from first array)
                            grossWt: isPrimary ? (e?.grosswt || 0) : 0,
                            netWt: isPrimary ? (e?.NetWt || 0) : 0,
                            // others: primary => 0, metal => Weight, finding => Wt
                            // otherWt: isPrimary ? 0 : (isFinding ? (ele?.Wt || 0) : (ele?.Weight || 0)),
                            // others: metal (primary or not) => Weight, finding => Wt
                            otherWt: isFinding ? (ele?.Wt || 0) : (ele?.Weight || 0),
                        };
                        metals = mergeMetalRows(metals, [metalRow]);
                    }
                    if (typeId === 3 && ele?.IsHSCOE === 1) {
                        miscHSCode1Amt += ele?.Amount;
                    }
                    if (typeId === 2 || typeId === 1 || (typeId === 3 && ele?.IsHSCOE !== 1)) {
                        diamondsColorStonesMiscs.push(ele);
                    }
                }
            });

            let obj = { ...e };
            obj.diamondsColorStonesMiscs = diamondsColorStonesMiscs;
            obj.metals = metals;
            obj.miscHSCode1Amt = miscHSCode1Amt;

            let findRecord = blankedArr.findIndex(element => element?.GroupJob === obj?.GroupJob && obj?.GroupJob !== "");
            if (findRecord === -1) {
                obj.Pcs = 1;
                blankedArr.push(obj);
            } else {
                if (blankedArr[findRecord]?.SrJobno !== obj?.GroupJob) {
                    blankedArr[findRecord].PO = obj?.PO;
                    blankedArr[findRecord].designno = obj?.designno;
                    blankedArr[findRecord].DesignImage = obj?.DesignImage;
                    blankedArr[findRecord].Categoryname = obj?.Categoryname;
                }
                blankedArr[findRecord].Pcs += 1;
                blankedArr[findRecord].grosswt += obj?.grosswt;
                blankedArr[findRecord].NetWt += obj?.NetWt;
                blankedArr[findRecord].MaKingCharge_Unit = (blankedArr[findRecord].MaKingCharge_Unit + obj?.MaKingCharge_Unit) / 2;
                blankedArr[findRecord].MakingAmount += obj?.MakingAmount;
                blankedArr[findRecord].TotalAmount += obj?.TotalAmount;
                blankedArr[findRecord].metals = mergeMetalRows(blankedArr[findRecord].metals, metals);
                blankedArr[findRecord].diamondsColorStonesMiscs = blankedArr[findRecord]?.diamondsColorStonesMiscs.concat(diamondsColorStonesMiscs);
                blankedArr[findRecord].miscHSCode1Amt += obj?.miscHSCode1Amt;
            }
        });
        // primary metal always first (stable sort keeps the rest in original order)
blankedArr.forEach((e) => {
    e.metals.sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0));
});

        let resultArr = [];
        blankedArr.forEach((e, i) => {
            let totalObj = {
                ...emptyRow(),
                diaColorPcs: 0,
                diaColorCts: 0,
                diamondColorStoneQuality: "Total",
                diaColorMiscAmount: 0,
                totalHallMark: 0,
                totalAmount: "",
                totalObjTital: true,
            }

            // rows = max(metal rows, diamond rows)
            let largestLength = e.metals.length > e.diamondsColorStonesMiscs.length ?
                e.metals.length :
                e.diamondsColorStonesMiscs.length;
            let totalCount = largestLength + 1;
            let designimage = false;

            Array.from({ length: largestLength }).forEach((ele, ind) => {
                let resultObj = emptyRow();

                // ---------- job level data (first row only) ----------
                if (ind === 0) {
                    resultObj.srNo = i + 1;
                    resultObj.srJobNo = e?.SrJobno;
                    resultObj.orderPoNumber = e?.PO;
                    resultObj.designNo = e?.designno;
                    resultObj.sencoDesignNo = e?.MFG_DesignNo;
                    resultObj.image = e?.DesignImage;
                    resultObj.category = e?.Categoryname;
                    resultObj.size = e?.Size;
                    if (e?.DesignImage === "") {
                        designimage = true;
                    }
                    resultObj.labourrate = NumberWithCommas(e?.MaKingCharge_Unit, 2);
                    resultObj.labourValue = NumberWithCommas(e?.MakingAmount, 2);
                    resultObj.totalLabour = NumberWithCommas(e?.MakingAmount, 2);
                    resultObj.totalHallMark = NumberWithCommas(e?.miscHSCode1Amt, 2);
                    resultObj.totalAmount = NumberWithCommas(e?.TotalAmount, 2);
                    totalssObj.totalAmount += e?.TotalAmount;
                };

                // ---------- metal / finding columns (one row each) ----------
                const metal = e?.metals[ind];
                if (metal) {
                    resultObj.MetalColor = metal.colorName;
                    resultObj.MetalPurity = metal.quality;
                    resultObj.pcs = metal.pcs;
                    if (metal.isPrimary) {
                        resultObj.grossWt = NumberWithCommas(metal.grossWt, 3);
                        resultObj.NetWt = NumberWithCommas(metal.netWt, 3);
                    }
                    resultObj.metalWtt = NumberWithCommas(metal.otherWt, 3);
                    resultObj.ktRate = metal.rate;
                    resultObj.goldAmount = metal.amount;
                }

                // ---------- diamond / stone / misc (unchanged) ----------
                if (e?.diamondsColorStonesMiscs[ind]) {
                    resultObj.diaColorPcs = e?.diamondsColorStonesMiscs[ind]?.Pcs;
                    totalObj.diaColorPcs += e?.diamondsColorStonesMiscs[ind]?.Pcs;
                    if (e.diamondsColorStonesMiscs[ind]?.MasterManagement_DiamondStoneTypeid === 3) {
                        let textComapre = (e?.diamondsColorStonesMiscs[ind]?.ShapeName).toLowerCase();
                        if (textComapre.includes("certification") || textComapre.includes("hallmark") || textComapre.includes("stamping")) {
                            e.diamondsColorStonesMiscs[ind].Wt = 0;
                        }
                    }

                    totalObj.diaColorCts += e.diamondsColorStonesMiscs[ind]?.Wt;
                    resultObj.diaColorCts = NumberWithCommas(e.diamondsColorStonesMiscs[ind]?.Wt, 3);
                    resultObj.diaColorRate = NumberWithCommas(e.diamondsColorStonesMiscs[ind]?.Rate, 2);
                    let shapeName = "";
                    let seiveGroup = "";
                    if (e.diamondsColorStonesMiscs[ind]?.MasterManagement_DiamondStoneTypeid === 1) {
                        shapeName = "DIA";
                        seiveGroup = e.diamondsColorStonesMiscs[ind]?.GroupName;
                    } else if (e.diamondsColorStonesMiscs[ind]?.MasterManagement_DiamondStoneTypeid === 2) {
                        shapeName = "CS";
                    } else if (e.diamondsColorStonesMiscs[ind]?.MasterManagement_DiamondStoneTypeid === 3) {
                        shapeName = "M";
                    }
                    resultObj.diamondColorStoneQuality = shapeName + " / " +
                        e.diamondsColorStonesMiscs[ind]?.ShapeName + " / " +
                        e.diamondsColorStonesMiscs[ind]?.QualityName + " / " +
                        e.diamondsColorStonesMiscs[ind]?.Colorname + " / " +
                        e.diamondsColorStonesMiscs[ind]?.SizeName;
                    if (e.diamondsColorStonesMiscs[ind]?.Amount !== 0 && e.diamondsColorStonesMiscs[ind]?.Amount !== "") {
                        resultObj.diaColorMiscAmount = NumberWithCommas(e.diamondsColorStonesMiscs[ind]?.Amount, 2);
                        totalObj.diaColorMiscAmount += e.diamondsColorStonesMiscs[ind]?.Amount;
                    }
                    resultObj.seiveGroup = seiveGroup;
                }
                resultArr.push(resultObj);
            });

            totalssObj.diaColorPcs += totalObj.diaColorPcs;
            totalssObj.diaColorCts += totalObj.diaColorCts;
            totalssObj.diaColorMiscAmount += totalObj?.diaColorMiscAmount;
            if (totalObj.diaColorMiscAmount !== 0 && totalObj.diaColorMiscAmount !== "") {
                totalObj.diaColorMiscAmount = NumberWithCommas(totalObj?.diaColorMiscAmount, 2);
            }

            if (totalObj.diaColorPcs === 0) {
                totalObj.diaColorPcs = ""
            }
            if (totalObj.diaColorCts === 0) {
                totalObj.diaColorCts = ""
            }
            resultArr.push(totalObj);

            if (totalCount < 5 && !designimage) {
                Array.from({ length: 5 - totalCount }).forEach(() => {
                    let blankLine = emptyRow();
                    blankLine.totalHallMark = 0;
                    resultArr.push(blankLine);
                });
            }
        });

        setTotal(totalssObj);
        setData(resultArr);
        setTimeout(() => {
            const button = document.getElementById('test-table-xls-button');
            button.click();
        }, 1000);
    }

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
                console.error(error);
            }
        }
        sendData();
    }, []);

    console.log("TCL: data", data)
    return (
        <>
            {loader ? <Loader /> : msg === "" ?
                <> <ReactHTMLTableToExcel
                    id="test-table-xls-button"
                    className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5 d-none "
                    table="table-to-xls"
                    filename={`Sale_Format_S_${header?.InvoiceNo}_${Date.now()}`}
                    sheet="tablexls"
                    buttonText="Download as XLS" />
                    <table id="table-to-xls" className=' d-none'>
                        <tbody>
                            <tr> <td colSpan={5}>{header?.customerfirmname} </td> </tr>
                            <tr> <td colSpan={5}>{header?.CustName}</td></tr>
                            <tr> <td colSpan={5}>{header?.customerAddress1}, {header?.customerAddress2}</td></tr>
                            <tr> <td colSpan={5}>{header?.customercity}, {header?.State}</td></tr>
                            <tr>
                                <td colSpan={5}>{header?.CompanyCountry}{header?.customerpincode}</td>
                                <td width={160}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={100}></td>
                                <td width={300}>Seno Gold Ltd Invoice No.: {header?.InvoiceNo}</td>
                                <td colSpan={2} style={{ textAlign: "center" }}>Date: {header?.EntryDate}</td>
                            </tr>
                            <tr>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Sr. No.</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Job No.</td>
                                <td width={200} style={{ textAlign: "center", fontWeight: "bold" }}>Order/ P.O.No....</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Design</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Senco</td>
                                <td width={160} style={{ textAlign: "center", fontWeight: "bold" }}>Images</td>
                                <td width={150} style={{ textAlign: "center", fontWeight: "bold" }}>Product </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Ornt.Size</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Metal </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>KT </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Pcs</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Gross </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Net </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Others</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>KT</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Metal</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Seive</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Dia</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Dia</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Dia/Stone</td>
                                <td width={300} style={{ textAlign: "center", fontWeight: "bold" }}>Stone / Diamond</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Dia</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Labour</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Labour</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Total</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Hallmark</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Total</td>
                            </tr>
                            <tr>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}></td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}></td>
                                <td width={200} style={{ textAlign: "center", fontWeight: "bold" }}></td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>No.</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Design No.</td>
                                <td width={160} style={{ textAlign: "center", fontWeight: "bold" }}></td>
                                <td width={150} style={{ textAlign: "center", fontWeight: "bold" }}>Category </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}></td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Colour </td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Purity</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}></td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Wt</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Wt</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Metal WTT.</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Rate</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Amount</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Group</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Pcs</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Cts</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Rate</td>
                                <td width={300} style={{ textAlign: "center", fontWeight: "bold" }}>Quality</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Value</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Rate</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Value</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Labour</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Value</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>Price</td>
                            </tr>
                            {data.length > 0 && data.map((e, i) => {
                                return <tr key={i}>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.srNo}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.srJobNo}</td>
                                    <td width={200} style={{ textAlign: "center" }}>{e?.orderPoNumber}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.designNo}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.sencoDesignNo}</td>
                                    <td width={160} style={{ textAlign: "center" }}>
                                        {(!e?.totalObjTital && e?.image !== "") && <img src={e?.image} alt="" onError={handleImageError} width={150} height={80} style={{ objectFit: "contain" }} />}
                                    </td>
                                    <td width={150} style={{ textAlign: "center" }}>{e?.category}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.size}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.MetalColor}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.MetalPurity}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.pcs !== "" && NumberWithCommas(+e?.pcs, 0)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.grossWt !== "" && fixedValues(+e?.grossWt, 3)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.NetWt !== "" && fixedValues(+e?.NetWt, 3)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.metalWtt !== "" && fixedValues(+e?.metalWtt, 3)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.ktRate && NumberWithCommas(+e?.ktRate, 2)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.goldAmount && NumberWithCommas(+e?.goldAmount, 2)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.seiveGroup}</td>
                                    <td width={100} style={{ textAlign: "center", fontWeight: e?.totalObjTital ? "bold" : "normal" }}>{e?.diaColorPcs}</td>
                                    <td width={100} style={{ textAlign: "center", fontWeight: e?.totalObjTital ? "bold" : "normal" }}>{e?.diaColorCts !== "" && fixedValues(+e?.diaColorCts, 3)}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.diaColorRate !== "" && e?.diaColorRate}</td>
                                    <td width={300} style={{ textAlign: "center", fontWeight: e?.totalObjTital ? "bold" : "normal" }}>{e?.diamondColorStoneQuality}</td>
                                    <td width={100} style={{ textAlign: "center", fontWeight: e?.totalObjTital ? "bold" : "normal" }} className='keep_zeroes_2' wch="5"> {(e?.diaColorMiscAmount !== "" && e?.diaColorMiscAmount !== 0) && e?.diaColorMiscAmount}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.labourrate}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.labourValue}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{e?.totalLabour}</td>
                                    <td width={100} style={{ textAlign: "center" }}>{(e?.totalHallMark === 0 || e?.totalHallMark === '') ? '' : e?.totalHallMark}</td>
                                    <td width={100} style={{ textAlign: "center", fontWeight: "bold" }}>{e?.totalAmount}</td>
                                </tr>
                            })}
                            <tr>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={200} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={160} style={{ textAlign: "center" }}> </td>
                                <td width={150} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center", fontWeight: total?.totalObjTital ? "bold" : "normal" }}>{total?.diaColorPcs}</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: total?.totalObjTital ? "bold" : "normal" }}>{total?.diaColorCts !== "" && fixedValues(+total?.diaColorCts, 3)}</td>
                                <td width={100} style={{ textAlign: "center" }}>{total?.diaColorRate !== "" && NumberWithCommas(+total?.diaColorRate, 2)}</td>
                                <td width={300} style={{ textAlign: "center", fontWeight: total?.totalObjTital ? "bold" : "normal" }}>{total?.diamondColorStoneQuality}</td>
                                <td width={100} style={{ textAlign: "center", fontWeight: total?.totalObjTital ? "bold" : "normal" }}>{(total?.diaColorMiscAmount !== "" && total?.diaColorMiscAmount !== 0) && NumberWithCommas(total?.diaColorMiscAmount, 2)}</td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center" }}></td>
                                <td width={100} style={{ textAlign: "center", fontWeight: "bold" }} className='keep_zeroes_2'>{NumberWithCommas(total?.totalAmount, 2)}</td>
                            </tr>
                        </tbody>
                    </table></> : <p className='text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto'>{msg}</p>}
        </>
    )
}

export default ExcelToJsonDownloads;