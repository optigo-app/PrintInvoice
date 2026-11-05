
// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMyMTAz&evn=U2FsZQ==&pnm=cGFja2luZyBsaXN0IG94&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=

import React, { useEffect, useState } from "react";
import {
    apiCall,
    checkMsg,
    fixedValues,
    formatAmount,
    isObjectEmpty,
    NumberWithCommas,
    mergeMetals,
    mergeFindings,
    mergeFindingsIntoPrimaryMetal,
} from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import ReactHTMLTableToExcel from "react-html-table-to-excel";
import { OrganizeInvoicePrintData } from "../../GlobalFunctions/OrganizeInvoicePrintData";
import { cloneDeep } from "lodash";

const NB = "\u00A0";

const PackingListOXExcel = ({ token, invoiceNo, printName, urls, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [msg, setMsg] = useState("");
    const [loader, setLoader] = useState(true);
    const [isImageWorking, setIsImageWorking] = useState(true);
    const [category, setCategory] = useState([]);
    const [address, setAddress] = useState([]);
    const [diamondDetails, setDiamondDetails] = useState([]);
    const [json2data, setJson2data] = useState([]);
    const [metalType, setMetaltype] = useState([]);

    // ALL FLAGS ARE ALWAYS TRUE IN EXCEL
    const sizeFlag = true;
    const discountflag = true;
    const duty = true;
    const metalLossFlag = true;
    const shipToFlag = true;
    const bankFlag = true;
    const termsFlag = true;
    const summarFlag = true;
    const companyDetail = true;
    const imgFlag = true;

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

    const mergeItemsAndCalculate = (items) => {
        const mergedItems = [];
        items.forEach((item) => {
            const idx = mergedItems.findIndex(
                (el) =>
                    el.ShapeName === item.ShapeName &&
                    el.QualityName === item.QualityName &&
                    el.Colorname === item.Colorname &&
                    el.SizeName === item.SizeName &&
                    el.Rate === item.Rate
            );
            if (idx !== -1) {
                const ex = mergedItems[idx];
                ex.Pcs += item.Pcs || 0;
                ex.Wt += item.Wt || 0;
                ex.Amount += item.Amount || 0;
                ex.Rate = (ex.Amount / ex.Wt).toFixed(2);
                ex.Amount = (ex.Wt * ex.Rate).toFixed(2);
            } else {
                mergedItems.push({ ...item });
            }
        });
        return mergedItems;
    };

    const loadData = (data) => {
        let addr = data?.BillPrint_Json[0]?.Printlable?.split("\r\n");
        data.BillPrint_Json[0].address = addr;
        setAddress(addr || []);

        const datas = OrganizeInvoicePrintData(
            data?.BillPrint_Json[0],
            data?.BillPrint_Json1,
            data?.BillPrint_Json2
        );
        setJson2data(data?.BillPrint_Json2 || []);

        // categories
        let categories = [];
        datas?.resultArray?.forEach((e) => {
            let f = categories.findIndex((ele) => ele?.label === e?.Categoryname);
            if (f === -1) categories.push({ label: e?.Categoryname, value: e?.Quantity });
            else categories[f].value += e?.Quantity;
        });
        setCategory(categories);

        if (!datas.labour) datas.labour = [];

        if (datas?.resultArray && datas.resultArray.length > 0) {
            datas.resultArray.forEach((item) => {
                if (item?.GroupJob !== "" && item?.metal?.length > 0) {
                    const makingChargeUnit = item?.MaKingCharge_Unit;
                    if (makingChargeUnit !== 0) {
                        item.metal.forEach((el) => {
                            const metalWt = el?.Wt || 0;
                            const makingCharge = metalWt * makingChargeUnit;
                            const existing = datas.labour.find((l) => l.MakingUnit === makingChargeUnit);
                            if (existing) {
                                existing.MetalWt += metalWt;
                                existing.MakingCharge += makingCharge;
                                existing.NetWt = (existing.NetWt || 0) + (item?.NetWt || 0);
                                existing.jobNo = Array.isArray(existing.jobNo)
                                    ? [...existing.jobNo, item?.SrJobno || item?.GroupJob]
                                    : [existing.jobNo, item?.SrJobno || item?.GroupJob];
                            } else {
                                datas.labour.push({
                                    jobNo: item?.SrJobno || item?.GroupJob,
                                    GroupjobNo: item?.GroupJob,
                                    NetWt: item?.NetWt,
                                    name: "Labour",
                                    MakingUnit: makingChargeUnit,
                                    MakingCharge: makingCharge,
                                    MetalWt: metalWt,
                                });
                            }
                        });
                    }
                }
            });
        }

        datas.header.PrintRemark = datas.header.PrintRemark?.replace(/<br\s*\/?>/gi, "");

        let finalArr = [];
        datas?.resultArray?.forEach((a) => {
            if (a?.GroupJob === "") {
                finalArr.push({ ...a });
            } else {
                let b = cloneDeep(a);
                let fr = finalArr.findIndex((el) => el?.GroupJob === b?.GroupJob);
                if (fr === -1) {
                    finalArr.push(b);
                } else {
                    const T = finalArr[fr];
                    if (T?.GroupJob !== T?.SrJobno) {
                        T.designno = b?.designno;
                        T.HUID = b?.HUID;
                    }
                    if (!T.DesignImage && b?.DesignImage) T.DesignImage = b?.DesignImage;

                    T.grosswt += b?.grosswt;
                    T.NetWt += b?.NetWt;
                    T.LossWt += b?.LossWt;
                    T.TotalAmount += b?.TotalAmount;
                    T.DiscountAmt += b?.DiscountAmt;
                    T.UnitCost += b?.UnitCost;
                    T.MakingAmount += b?.MakingAmount;
                    T.OtherCharges += b?.OtherCharges;
                    T.TotalDiamondHandling += b?.TotalDiamondHandling;
                    T.Quantity += b?.Quantity;
                    T.Wastage += b?.Wastage;

                    T.diamonds = [...T?.diamonds, ...b?.diamonds]?.flat();
                    T.colorstone = [...T?.colorstone, ...b?.colorstone]?.flat();
                    T.metal = [...T?.metal, ...b?.metal]?.flat();
                    T.misc = [...T?.misc, ...b?.misc]?.flat();
                    T.misc_0List = [...T?.misc_0List, ...b?.misc_0List]?.flat();
                    T.finding = [...T?.finding, ...b?.finding]?.flat();

                    const mergedOtherDetails = [...T?.other_details_array, ...b?.other_details_array];
                    T.other_details_array = mergedOtherDetails.reduce((acc, curr) => {
                        const existing = acc.find((item) => item.label === curr.label);
                        if (existing) {
                            existing.amtval += curr.amtval;
                            existing.value = (parseFloat(existing.value || 0) + curr.amtval).toFixed(2);
                        } else {
                            acc.push({ ...curr });
                        }
                        return acc;
                    }, []);
                    T.other_details_array_amount += b?.other_details_array_amount;

                    T.totals.diamonds.Wt += b?.totals?.diamonds?.Wt;
                    T.totals.diamonds.Pcs += b?.totals?.diamonds?.Pcs;
                    T.totals.diamonds.Amount += b?.totals?.diamonds?.Amount;
                    T.totals.diamonds.SettingAmount += b?.totals?.diamonds?.SettingAmount;

                    T.totals.finding.Wt += b?.totals?.finding?.Wt;
                    T.totals.finding.Rate = b?.totals?.finding?.Rate;
                    T.totals.finding.Pcs += b?.totals?.finding?.Pcs;
                    T.totals.finding.Amount += b?.totals?.finding?.Amount;
                    T.totals.finding.SettingAmount += b?.totals?.finding?.SettingAmount;

                    T.totals.colorstone.Wt += b?.totals?.colorstone?.Wt;
                    T.totals.colorstone.Pcs += b?.totals?.colorstone?.Pcs;
                    T.totals.colorstone.Amount += b?.totals?.colorstone?.Amount;
                    T.totals.colorstone.SettingAmount += b?.totals?.colorstone?.SettingAmount;

                    T.totals.misc.Wt += b?.totals?.misc?.Wt;
                    T.totals.misc.Pcs += b?.totals?.misc?.Pcs;
                    T.totals.misc.Amount += b?.totals?.misc?.Amount;
                    T.totals.misc.SettingAmount += b?.totals?.misc?.SettingAmount;
                    T.totals.misc.IsHSCODE_0_amount += b?.totals?.misc?.IsHSCODE_0_amount;
                    T.totals.misc.IsHSCODE_0_pcs += b?.totals?.misc?.IsHSCODE_0_pcs;
                    T.totals.misc.IsHSCODE_0_wt += b?.totals?.misc?.IsHSCODE_0_wt;

                    T.totals.metal.Amount += b?.totals?.metal?.Amount;
                    T.totals.metal.Wt += b?.totals?.metal?.Wt;
                    T.totals.metal.Pcs += b?.totals?.metal?.Pcs;
                    T.totals.metal.IsNotPrimaryMetalAmount += b?.totals?.metal?.IsNotPrimaryMetalAmount;
                    T.totals.metal.IsNotPrimaryMetalPcs += b?.totals?.metal?.IsNotPrimaryMetalPcs;
                    T.totals.metal.IsNotPrimaryMetalSettingAmount += b?.totals?.metal?.IsNotPrimaryMetalSettingAmount;
                    T.totals.metal.IsNotPrimaryMetalWt += b?.totals?.metal?.IsNotPrimaryMetalWt;
                    T.totals.metal.IsPrimaryMetalAmount += b?.totals?.metal?.IsPrimaryMetalAmount;
                    T.totals.metal.IsPrimaryMetalPcs += b?.totals?.metal?.IsPrimaryMetalPcs;
                    T.totals.metal.IsPrimaryMetalSettingAmount += b?.totals?.metal?.IsPrimaryMetalSettingAmount;
                    T.totals.metal.IsPrimaryMetalWt += b?.totals?.metal?.IsPrimaryMetalWt;
                }
            }
        });

        finalArr.forEach((rec) => {
            if (rec?.GroupJob !== "") {
                rec.colorstone = mergeItemsAndCalculate(rec.colorstone);
                rec.misc_0List = mergeItemsAndCalculate(rec.misc_0List);
            }
        });
        datas.resultArray = finalArr;

        datas?.resultArray?.forEach((e) => {
            let met2 = [];
            e?.metal?.forEach((a) => {
                if (e?.GroupJob !== "") {
                    let obj = { ...a };
                    obj.GroupJob = e?.GroupJob;
                    met2.push(obj);
                }
            });
            let met3 = [];
            met2.forEach((a) => {
                let findrec = met3.findIndex((el) => el?.StockBarcode === el?.GroupJob);
                if (findrec === -1) met3.push(a);
                else met3[findrec].Wt += a?.Wt;
            });
            if (e?.GroupJob !== "") e.metal = met3;
        });

        // metal type summary
        let json1Arr = datas?.resultArray || [];
        let metaltypeResult = [];
        json1Arr.forEach((obj) => {
            let diaWt = 0;
            obj?.diamonds?.forEach((e) => {
                diaWt += +e?.Wt;
            });
            const key1 = obj?.MetalTypePurity;
            const key5 = obj?.NetWt;
            const foundIndex = metaltypeResult.findIndex((item) => item.metalType === key1);
            if (foundIndex === -1) {
                metaltypeResult.push({
                    metalType: key1,
                    fineWt: obj?.convertednetwt,
                    diaWt: diaWt,
                    grosswt: obj?.grosswt,
                    NetWt: key5,
                    MetalAmount: obj?.MetalAmount,
                    tunch: obj?.Tunch,
                    pureWt: +((obj?.Tunch * key5) / 100).toFixed(3),
                });
            } else {
                const m = metaltypeResult[foundIndex];
                m.fineWt += obj?.convertednetwt;
                m.diaWt += diaWt;
                m.grosswt += obj?.grosswt;
                m.NetWt += key5;
                m.MetalAmount += obj?.MetalAmount;
                m.tunch = obj?.Tunch;
                m.pureWt += +((obj?.Tunch * key5) / 100).toFixed(3);
            }
        });
        setMetaltype(metaltypeResult);

        setResult(datas);

        // diamond detail
        let diamondDetail = [];
        data?.BillPrint_Json2?.forEach((e) => {
            if (e?.MasterManagement_DiamondStoneTypeid === 1) {
                let fd = diamondDetail.findIndex(
                    (ele) =>
                        ele?.ShapeName === e?.ShapeName &&
                        ele?.QualityName === e?.QualityName &&
                        ele?.Colorname === e?.Colorname
                );
                if (fd === -1) diamondDetail.push({ ...e });
                else {
                    diamondDetail[fd].Pcs += e?.Pcs;
                    diamondDetail[fd].Wt += e?.Wt;
                    diamondDetail[fd].Amount += e?.Amount;
                }
            }
        });

        let findRND = [];
        let remaingDia = [];
        diamondDetail.forEach((ele) => {
            (ele?.ShapeName === "RND" ? findRND : remaingDia).push(ele);
        });
        const sortFn = (a, b) =>
            a.ShapeName !== b.ShapeName
                ? a.ShapeName.localeCompare(b.ShapeName)
                : a.QualityName !== b.QualityName
                ? a.QualityName.localeCompare(b.QualityName)
                : a.Colorname.localeCompare(b.Colorname);
        findRND.sort(sortFn);
        remaingDia.sort(sortFn);

        let diaResultArr = [];
        if (findRND?.length > 6) {
            let arr = findRND.slice(0, 6);
            let anotherArr = [...findRND.slice(6), remaingDia].flat();
            let obj = { ...anotherArr[0] };
            anotherArr?.reduce((acc, cobj) => {
                obj.Pcs += cobj?.Pcs;
                obj.Wt += cobj?.Wt;
                obj.Amount += cobj?.Amount;
            }, obj);
            obj.ShapeName = "OTHER";
            diaResultArr = [...arr, obj].flat();
        } else {
            let arr = [...findRND].flat();
            let smallArr = [...remaingDia.slice(0, 6 - findRND?.length)].flat();
            let largeArr = [...remaingDia.slice(6 - findRND?.length)].flat();
            let finalArr2 = [...arr, ...smallArr].flat();
            let obj = { ...largeArr[0] };
            obj.Pcs = 0;
            obj.Wt = 0;
            obj.Amount = 0;
            largeArr?.reduce((acc, cobj) => {
                obj.Pcs += cobj?.Pcs;
                obj.Wt += cobj?.Wt;
                obj.Amount += cobj?.Amount;
            }, obj);
            obj.ShapeName = "OTHER";
            diaResultArr = [...finalArr2, obj].flat();
        }
        setDiamondDetails(diaResultArr);

        setTimeout(() => {
            const button = document.getElementById("test-table-xls-button");
            if (button) button.click();
        }, 800);
    };

    const handleImageErrors = () => setIsImageWorking(false);
    const handleImgErr = (ev) => {
        ev.target.onerror = null;
        ev.target.style.display = "none";
    };

    // ---------- derived data ----------
    const R = result?.header?.CurrencyExchRate || 1;

    const totalMakingAmount = result?.resultArray?.reduce((acc, e) => {
        const calculation = e?.MakingChargeOnid == 4 ? e?.MaKingCharge_Unit : e?.MakingAmount;
        return acc + (calculation || 0);
    }, 0);

    const TotalDuty = result?.resultArray?.reduce((acc, e) => acc + (e?.CustomDuty_Amount || 0), 0);

    const mergeMiscData = (dataArray) =>
        Object.values(
            (dataArray || []).reduce((accumulator, currentItem) => {
                const shapeName = currentItem.Shape_Code?.toLowerCase() || "";
                const QualityName = currentItem.Quality_Code?.toLowerCase() || "";
                const isRateOnPcs = currentItem.isRateOnPcs ?? currentItem.IsRateOnPcs ?? "0";
                const ColorName = currentItem.Color_Code?.toLowerCase() || "";
                const SizeName = currentItem.SizeName?.toLowerCase() || "";
                const Rate = currentItem.Rate || 0;
                const key = [shapeName, QualityName, ColorName, sizeFlag ? SizeName : "", Rate, isRateOnPcs]
                    .filter(Boolean)
                    .join("_");
                if (!accumulator[key]) {
                    accumulator[key] = { ...currentItem };
                } else {
                    accumulator[key].Pcs += currentItem.Pcs || 0;
                    accumulator[key].Wt += currentItem.Wt || 0;
                    accumulator[key].Amount += currentItem.Amount || 0;
                    accumulator[key].RMwt += currentItem.RMwt || 0;
                    accumulator[key].FineWt += currentItem.FineWt || 0;
                    if (accumulator[key].Pcs > 0) {
                        accumulator[key].pointer = accumulator[key].Wt / accumulator[key].Pcs;
                    }
                }
                return accumulator;
            }, {})
        );

    const mergeDiadetails = (dataArray) => {
        if (!dataArray || !Array.isArray(dataArray)) return [];
        const mergedMap = dataArray.reduce((acc, current) => {
            const shapeName = current.Shape_Code?.toLowerCase() || "";
            const QualityName = current.Quality_Code?.toLowerCase() || "";
            const isRateOnPcs = current.isRateOnPcs ?? current.IsRateOnPcs ?? "0";
            const ColorName = current.Color_Code?.toLowerCase() || "";
            const SizeName = current.SizeName?.toLowerCase() || "";
            const Rate = current.Rate || 0;
            const isSolGem = String(current.IsSolGem ?? "0");
            const typename = String(current?.MaterialTypeName || "").toLowerCase();
            const key = [shapeName, QualityName, ColorName, sizeFlag ? SizeName : "", Rate, isSolGem, typename, isRateOnPcs]
                .filter(Boolean)
                .join("_");
            if (!acc[key]) {
                acc[key] = { ...current };
            } else {
                acc[key].Pcs += current.Pcs || 0;
                acc[key].Wt = Number((acc[key].Wt + (current.Wt || 0)).toFixed(4));
                acc[key].Amount += current.Amount || 0;
                acc[key].Rate = Number((Number(acc[key].Rate || 0) + Number(current.Rate || 0)).toFixed(4));
                acc[key].FineWt += current.FineWt || 0;
                if (acc[key].Pcs > 0) {
                    acc[key].pointer = Number((acc[key].Wt / acc[key].Pcs).toFixed(4));
                }
            }
            return acc;
        }, {});
        return Object.values(mergedMap);
    };

    const discountCriteria = [
        { key: "DiamondDiscount", isAmountKey: "IsDiamondDiscInAmount", label: "Dia", disAmount: "DiamondDiscountAmount" },
        { key: "MetalDiscount", isAmountKey: "IsMetalDiscInAmount", label: "Metal", disAmount: "MetalDiscountAmount" },
        { key: "StoneDiscount", isAmountKey: "IsStoneDiscInAmount", label: "CS", disAmount: "StoneDiscountAmount" },
        { key: "LabourDiscount", isAmountKey: "IsLabourDiscInAmount", label: "Labour", disAmount: "LabourDiscountAmount" },
        { key: "SolitaireDiscount", isAmountKey: "IsSolitaireDiscInAmount", label: "Solitaire", disAmount: "SolitaireDiscountAmount1" },
        { key: "MiscDiscount", isAmountKey: "IsMiscDiscInAmount", label: "Misc", disAmount: "MiscDiscountAmount" },
    ];

    const Brokerage = result?.header?.BrokerageDet
        ? result.header.BrokerageDet
              .split("|")
              .filter((item) => item.trim() !== "")
              .map((item) => {
                  const [key, value] = item.trim().split("-");
                  const parsedVal = parseFloat(value);
                  return { [key?.trim()]: isNaN(parsedVal) ? 0 : parsedVal };
              })
        : [];

    const MetalData = Object.values(
        (json2data || [])
            .filter((item) => item.MasterManagement_DiamondStoneTypeid === 4 || item.MasterManagement_DiamondStoneTypeid === 5)
            .reduce((acc, item) => {
                const shape = item.ShapeName;
                const size = parseFloat(item.SizeName) || 0;
                const purewt = Number(((item.Weight * size) / 100).toFixed(3));
                if (!acc[shape]) {
                    acc[shape] = { ShapeName: shape, TotalPcs: 0, TotalWt: 0, TotalPureWt: 0, TotalAmount: 0 };
                }
                acc[shape].TotalPcs += item.Pcs || 0;
                acc[shape].TotalWt += item.Wt || 0;
                acc[shape].TotalPureWt += purewt;
                acc[shape].TotalAmount += item.Amount || 0;
                return acc;
            }, {})
    );

    const getKaratValue = (mt) => {
        let match = (mt || "").match(/(\d+(\.\d+)?)/);
        return match ? parseFloat(match[0]) : 0;
    };
    const sortedData = [...metalType].sort((a, b) => getKaratValue(a.metalType) - getKaratValue(b.metalType));

    const buildLabourRows = (e) => {
        const secondaryMetals = e?.metal?.filter((m) => m?.IsPrimaryMetal === 0) || [];
        const rows = [{ rate: e?.MaKingCharge_Unit, amount: e?.MakingAmount || 0 }];
        for (const metal of secondaryMetals) {
            const rateB = metal?.SettingRate;
            const amountB = metal?.SettingAmount || 0;
            const existingRow = rows.find((row) => row.rate == rateB);
            if (existingRow) existingRow.amount += amountB;
            else rows.push({ rate: rateB, amount: amountB });
        }
        return rows;
    };

    const calcExtraCharge = (e) => {
        const labourRows = buildLabourRows(e);
        const labourTotal = labourRows.reduce((sum, row) => sum + (row.amount || 0), 0);
        return (
            (e?.OtherCharges || 0) +
            (e?.TotalDiamondHandling || 0) +
            (e?.totals?.misc?.IsHSCODE_1_amount || 0) +
            (e?.totals?.misc?.IsHSCODE_2_amount || 0) +
            (e?.totals?.misc?.IsHSCODE_3_amount || 0) +
            (e?.totals?.diamonds?.SettingAmount || 0) +
            (e?.totals?.colorstone?.SettingAmount || 0) +
            (e?.totals?.finding?.SettingAmount || 0) +
            (e?.GroupJob !== "" ? (e?.MaKingCharge_Unit || 0) * (e?.totals?.metal?.Wt || 0) : labourTotal)
        );
    };

    const GrandfinalAmount =
        result?.resultArray?.reduce((sum, e) => sum + calcExtraCharge(e) / R, 0) || 0;

    // ---------- styles ----------
    const B = "1px solid #000";
    const BL = "1px solid #989898";
    const bgColor = { backgroundColor: "#F5F5F5" };
    const bgHead = { backgroundColor: "#E8E8E8" };
    const cellB = { border: B, verticalAlign: "top" };
    const right = { textAlign: "right" };
    const center = { textAlign: "center" };
    const wrap = { wordBreak: "break-word", overflowWrap: "break-word", wordWrap: "break-word" };

    const Stack = ({ lines, field, style }) =>
        lines.length === 0
            ? NB
            : lines.map((l, k) => (
                  <div key={k} style={style}>
                      {l[field] === undefined || l[field] === null || l[field] === "" ? NB : l[field]}
                  </div>
              ));

    const showNum = (v, d = 3) => (v === undefined || v === null || isNaN(v) ? "" : Number(v).toFixed(d));
    const amt = (v) => formatAmount((v || 0) / R);

    const colSpanTotal = 26;

    const buildSummaryLists = () => {
        const weights = [];
        MetalData.forEach((e) => weights.push({ l: e?.ShapeName, v: `${fixedValues(e?.TotalPureWt, 3)} gm`, b: true }));
        weights.push({ l: "GROSS WT", v: `${fixedValues(result?.mainTotal?.grosswt, 3)} gm`, b: true });
        weights.push({
            l: "*(G+D) WT",
            v: `${NumberWithCommas(result?.mainTotal?.NetWt + result?.mainTotal?.diamonds?.Wt / 5, 3)} gm`,
            b: true,
        });
        weights.push({ l: "NET WT", v: `${fixedValues(result?.mainTotal?.NetWt, 3)} gm`, b: true });
        weights.push({ l: "LOSSS WT", v: `${result?.mainTotal?.LossWt?.toFixed(3)} gm`, b: true });
        weights.push({
            l: "DIAMOND WT",
            v: `${NumberWithCommas(result?.mainTotal?.diamonds?.Pcs - result?.mainTotal?.solitaire?.Pcs, 0)} / ${NumberWithCommas(
                result?.mainTotal?.diamonds?.Wt - result?.mainTotal?.solitaire?.Wt,
                3
            )} cts`,
            b: true,
        });
        weights.push({
            l: "SOLITAIRE WT",
            v: `${NumberWithCommas(result?.mainTotal?.solitaire?.Pcs, 0)} / ${NumberWithCommas(result?.mainTotal?.solitaire?.Wt, 3)} cts`,
            b: true,
        });
        weights.push({
            l: "STONE WT",
            v: `${NumberWithCommas(result?.mainTotal?.colorstone?.Pcs - result?.mainTotal?.gemstone?.Pcs, 0)} / ${NumberWithCommas(
                result?.mainTotal?.colorstone?.Wt - result?.mainTotal?.gemstone?.Wt,
                3
            )} cts`,
            b: true,
        });
        weights.push({
            l: "GEMSTONE WT",
            v: `${NumberWithCommas(result?.mainTotal?.gemstone?.Pcs, 0)} / ${NumberWithCommas(result?.mainTotal?.gemstone?.Wt, 3)} cts`,
            b: true,
        });
        weights.push({
            l: "MISC WT",
            v: `${NumberWithCommas(result?.mainTotal?.misc?.Pcs, 0)} / ${NumberWithCommas(result?.mainTotal?.misc?.Wt, 3)} cts`,
            b: true,
        });
        if (result?.header?.Privilege_discount !== 0) {
            weights.push({ l: "Privilege Discount", v: `- ${result?.header?.Privilege_discount}`, b: true });
        }

        const amounts = [];
        MetalData.forEach((e) =>
            amounts.push({ l: e?.ShapeName, v: NumberWithCommas(e?.TotalAmount / R, 2), b: true })
        );
        amounts.push({
            l: "DIAMOND",
            v: NumberWithCommas(result?.mainTotal?.diamonds?.Amount - result?.mainTotal?.solitaire?.Amount, 2),
            b: true,
        });
        amounts.push({ l: "SOLITAIRE", v: NumberWithCommas(result?.mainTotal?.solitaire?.Amount, 2), b: true });
        amounts.push({
            l: "CST",
            v: NumberWithCommas(result?.mainTotal?.colorstone?.Amount - result?.mainTotal?.gemstone?.Amount, 2),
            b: true,
        });
        amounts.push({ l: "GEMSTONE", v: NumberWithCommas(result?.mainTotal?.gemstone?.Amount, 2), b: true });
        amounts.push({ l: "MISC", v: NumberWithCommas(result?.mainTotal?.misc?.Amount, 2), b: true });
        amounts.push({ l: "MAKING", v: NumberWithCommas(totalMakingAmount, 2), b: true });
        amounts.push({ l: "OTHER", v: NumberWithCommas(result?.mainTotal?.OtherCharges, 2), b: true });
        amounts.push({ l: "LESS", v: NumberWithCommas(result?.header?.AddLess, 2), b: true });

        const dia = (diamondDetails || [])
            .filter((e) => e?.Wt !== undefined)
            .map((e) => ({
                l: e?.ShapeName === "OTHER" ? e?.ShapeName : `${e?.ShapeName} ${e?.QualityName} ${e?.Colorname}`,
                v: `${NumberWithCommas(e?.Pcs, 0)}/${NumberWithCommas(e?.Wt, 3)} Cts`,
            }));

        const other = [];
        Brokerage.forEach((e) => {
            const key = Object.keys(e)[0];
            other.push({ l: key?.toUpperCase(), v: NumberWithCommas(e[key], 2) });
        });
        category.forEach((e) => other.push({ l: e?.label, v: NumberWithCommas(e?.value, 0) }));

        const bank = [
            `Bank name: ${result?.header?.bankname || ""}`,
            `Branch: ${result?.header?.bankaddress || ""}`,
            `Account Name: ${result?.header?.accountname || ""}`,
            `Account No: ${result?.header?.accountnumber || ""}`,
            `RTGS NEFT IFSC: ${result?.header?.rtgs_neft_ifsc || ""}`,
        ];

        return { weights, amounts, dia, other, bank };
    };

    // ---------- render ----------
    const renderTable = () => {
        const { weights, amounts, dia, other, bank } = buildSummaryLists();
        const sumRows = Math.max(weights.length, amounts.length, dia.length, other.length, bank.length);

        return (
            <table id="table-to-xls" className="d-none" style={{ borderCollapse: "collapse" }}>
                <tbody>
                    {/* ---------- Header Label ---------- */}
                    <tr>
                        <td colSpan={colSpanTotal} style={{ fontWeight: "bold", fontSize: "16px", ...bgHead }}>
                            {result?.header?.PrintHeadLabel || NB}
                        </td>
                    </tr>

                    {/* ---------- Company details + logo ---------- */}
                    <tr>
                        <td colSpan={20} style={{ fontWeight: "bold" }}>{result?.header?.CompanyFullName}</td>
                        <td colSpan={6} rowSpan={7} style={{ textAlign: "right", verticalAlign: "top" }} width={150} height={120}>
                            {isImageWorking && result?.header?.PrintLogo !== "" && (
                                <img
                                    src={result?.header?.PrintLogo}
                                    alt=""
                                    onError={handleImageErrors}
                                    width={120}
                                    height={120}
                                />
                            )}
                        </td>
                    </tr>
                    <tr><td colSpan={20}>{result?.header?.CompanyAddress || NB}</td></tr>
                    <tr><td colSpan={20}>{result?.header?.CompanyAddress2 || NB}</td></tr>
                    <tr>
                        <td colSpan={20}>
                            {result?.header?.CompanyCity !== "" && `${result?.header?.CompanyCity}`}
                            {result?.header?.CompanyPinCode !== "" && `-${result?.header?.CompanyPinCode},`}
                            {result?.header?.CompanyState !== "" && `${result?.header?.CompanyState}`}
                            {result?.header?.CompanyCountry !== "" && `${result?.header?.CompanyCountry}`}
                        </td>
                    </tr>
                    <tr><td colSpan={20}>{result?.header?.CompanyTellNo !== "" ? `T ${result?.header?.CompanyTellNo}` : NB}</td></tr>
                    <tr>
                        <td colSpan={20}>
                            {result?.header?.CompanyEmail} {result?.header?.CompanyWebsite !== "" && `| ${result?.header?.CompanyWebsite}`}
                        </td>
                    </tr>
                    <tr>
                        <td colSpan={20}>
                            {result?.header?.Company_VAT_GST_No}
                            {result?.header?.Company_CST_STATE_No !== "" && `| ${result?.header?.Company_CST_STATE}`}
                            {result?.header?.Company_CST_STATE_No !== "" && `-${result?.header?.Company_CST_STATE_No}`}{" "}
                            {result?.header?.Pannumber !== "" && `| PAN-${result?.header?.Pannumber}`}
                        </td>
                    </tr>

                    <tr><td colSpan={colSpanTotal}>{NB}</td></tr>

                   {/* ---------- Bill To / Ship To / Bill details ---------- */}
{(() => {
    const clean = (arr) =>
        arr.filter((x) => x !== undefined && x !== null && String(x).trim() !== "");

    const billLines = clean([
        result?.header?.lblBillTo,
        result?.header?.customerfirmname,
        result?.header?.customerAddress2,
        result?.header?.customerAddress1,
        result?.header?.customerAddress3,
        [
            result?.header?.customercity1 ? ` ${result?.header?.customercity1}` : "",
            result?.header?.PinCode ? ` - ${result?.header?.PinCode}` : "",
        ].join(""),
        result?.header?.customeremail1,
        result?.header?.vat_cst_pan,
        result?.header?.Cust_CST_STATE_No !== ""
            ? `${result?.header?.Cust_CST_STATE}-${result?.header?.Cust_CST_STATE_No}`
            : "",
    ]);

    const shipLines = clean([
        "Ship To,",
        result?.header?.customerfirmname,
        ...(address || []),
    ]);

    const rightLines = [];
    if (result?.header?.InvoiceNo !== "")
        rightLines.push({ l: "BILL NO : ", v: result?.header?.InvoiceNo });
    if (result?.header?.EntryDate !== "")
        rightLines.push({ l: "DATE : ", v: result?.header?.EntryDate });
    if (result?.header?.HSN_No !== "")
        rightLines.push({ l: "HSN : ", v: result?.header?.HSN_No });

    const total = Math.max(billLines.length, shipLines.length, rightLines.length);

    return Array.from({ length: total }).map((_, k) => {
        const first = k === 0;
        const last = k === total - 1;
        const top = first ? { borderTop: B } : {};
        const bottom = last ? { borderBottom: B } : {};
        return (
            <tr key={`bs-${k}`}>
                <td
                    colSpan={8}
                    style={{ borderLeft: B, borderRight: B, ...top, ...bottom, ...wrap, fontWeight: k === 1 ? "bold" : "normal" }}
                >
                    {billLines[k] ?? NB}
                </td>
                <td
                    colSpan={8}
                    style={{ borderRight: B, ...top, ...bottom, ...wrap, fontWeight: k === 1 ? "bold" : "normal" }}
                >
                    {shipLines[k] ?? NB}
                </td>
                <td colSpan={10} style={{ borderRight: B, ...top, ...bottom }}>
                    {rightLines[k] ? (
                        <>
                            <b>{rightLines[k].l}</b>
                            {rightLines[k].v}
                        </>
                    ) : (
                        NB
                    )}
                </td>
            </tr>
        );
    });
})()}

                    <tr><td colSpan={colSpanTotal}>{NB}</td></tr>

                    {/* ---------- Table head ---------- */}
                    <tr>
                        <th rowSpan={2} width={30} style={{ ...cellB, ...bgHead, ...center }}>Sr</th>
                        <th rowSpan={2} width={150} style={{ ...cellB, ...bgHead, ...center }}>Design</th>
                        <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Diamond</th>
                        <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Metal</th>
                        <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Stone &amp; Misc</th>
                        <th colSpan={3} style={{ ...cellB, ...bgHead, ...center }}>Labour &amp; Other Charges</th>
                        <th rowSpan={2} width={80} style={{ ...cellB, ...bgHead, ...center }}>Duty Amount</th>
                        <th rowSpan={2} width={110} style={{ ...cellB, ...bgHead, ...center }}>Discount</th>
                        <th rowSpan={2} width={90} style={{ ...cellB, ...bgHead, ...center }}>Total Amount</th>
                    </tr>
                    <tr>
                        {/* Diamond */}
                        <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
                        <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
                        <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
                        {/* Metal */}
                        <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Quality</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Net</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Pure</th>
                        <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Loss</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
                        {/* Stone & Misc */}
                        <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
                        <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
                        <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
                        {/* Labour */}
                        <th width={80} style={{ ...cellB, ...bgHead, ...center }}>Charges</th>
                        <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
                        <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
                    </tr>

                    {/* ---------- Table rows ---------- */}
                    {result?.resultArray?.map((e, i) => {
                        const extraCharge = calcExtraCharge(e);
                        const finalAmount = extraCharge / R;
                        const labourRows = buildLabourRows(e);

                        const discountDisplay = discountCriteria
                            .filter(({ key }) => e?.[key] > 0)
                            .map(({ key, isAmountKey, label, disAmount }) => {
                                const num = Number(e[key]);
                                const decimals = e[isAmountKey] === 1 ? 3 : 2;
                                const val = num.toFixed(decimals);
                                const am = Number(e[disAmount]);
                                const discountValue =
                                    e[isAmountKey] === 0
                                        ? `${Number(val)?.toFixed(0)}% ${am} `
                                        : `${(val / R)?.toFixed(2)}`;
                                return { label, value: discountValue };
                            });

                        const mergedFindings = mergeFindings(e?.finding);
                        const mergedMetals = mergeMetals(e?.metal);
                        const miscdata = mergeMiscData(e?.misc_0List);
                        const diamonddata = mergeDiadetails(e?.diamonds);
                        const colorstonedata = mergeDiadetails(e?.colorstone);
                        const { findings: finalFindings, metals: finalMetals } = mergeFindingsIntoPrimaryMetal(
                            mergedFindings,
                            mergedMetals
                        );

                        // ---- Diamond lines ----
                        const getFirstNumber = (val) => {
                            if (!val) return 0;
                            const match = String(val).match(/[\d.]+/);
                            return match ? parseFloat(match[0]) : 0;
                        };
                        const diaLines = diamonddata
                            .slice()
                            .sort((a, b) => {
                                const aCustom = a?.SizeName?.toLowerCase() === "custom";
                                const bCustom = b?.SizeName?.toLowerCase() === "custom";
                                if (aCustom && !bCustom) return 1;
                                if (!aCustom && bCustom) return -1;
                                if (!aCustom && !bCustom) return getFirstNumber(a?.SizeName) - getFirstNumber(b?.SizeName);
                                return getFirstNumber(b?.CustomSize) - getFirstNumber(a?.CustomSize);
                            })
                            .map((el) => ({
                                code: `${el?.IsSolGem === 1 ? "S:" : ""}${el?.MaterialTypeName?.slice(0, 3) || ""} ${el?.Shape_Code} ${el?.Quality_Code} ${el?.Color_Code}`,
                                size: el?.SizeName === "Custom" ? "C:" + el?.CustomSize : el?.SizeName,
                                pcs: el?.Pcs,
                                wt: el?.Wt?.toFixed(3),
                                rate:
                                    formatAmount(
                                        ((el?.Amount / (el?.isRateOnPcs == "1" ? el?.Pcs : el?.Wt)) / R)?.toFixed(2)
                                    ) + (el?.isRateOnPcs == "1" ? "/PC" : ""),
                                amount: formatAmount(el?.Amount / R),
                            }));

                        // ---- Metal lines (metals + findings) ----
                        const sortedMetals = finalMetals
                            ?.slice()
                            ?.sort((a, b) => {
                                const aG = a?.StockBarcode === e?.GroupJob ? 1 : 0;
                                const bG = b?.StockBarcode === e?.GroupJob ? 1 : 0;
                                if (aG !== bG) return bG - aG;
                                const aP = a?.IsPrimaryMetal === 1 ? 1 : 0;
                                const bP = b?.IsPrimaryMetal === 1 ? 1 : 0;
                                if (aP !== bP) return bP - aP;
                                return 0;
                            });

                        const metalLines = [];
                        sortedMetals?.forEach((el) => {
                            metalLines.push({
                                q: `${el?.ShapeName} ${el?.QualityName}`,
                                net:
                                    el?.IsPrimaryMetal == 1
                                        ? (
                                              el?.Weight -
                                              e?.LossWt -
                                              (evn == "RkcgUHVyY2hhc2U=" ? e?.totals?.finding?.Wt : 0) -
                                              (evn == "RkcgUHVyY2hhc2U=" ? e?.totals?.metal?.IsNotPrimaryMetalWt : 0)
                                          )?.toFixed(3)
                                        : el?.Weight?.toFixed(3),
                                pure: Number(((el?.Weight * el?.SizeName) / 100).toFixed(3)).toFixed(3),
                                loss: el?.IsPrimaryMetal == 1 ? el?.LossWt?.toFixed(2) : "",
                                rate: el?.Rate?.toFixed(2),
                                amount: (el?.Amount / R)?.toFixed(2),
                            });
                        });
                        const primaryRate = e?.metal?.filter((m) => m?.IsPrimaryMetal === 1)[0]?.Rate;
                        finalFindings?.forEach((data) => {
                            metalLines.push({
                                q: e?.GroupJob !== "" ? "FINDING ACCESSORIES" : "F:" + data?.FindingTypename + " " + data?.QualityName,
                                net: data?.Wt?.toFixed(3),
                                pure: Number(((data?.Weight * data?.SizeName) / 100).toFixed(3)).toFixed(3),
                                loss: "",
                                rate: e?.GroupJob !== "" ? primaryRate?.toFixed(2) : data?.Rate?.toFixed(2),
                                amount:
                                    e?.GroupJob !== ""
                                        ? ((primaryRate * (parseFloat(data?.Wt) || 0)) / R)?.toFixed(2)
                                        : (data?.Amount / R)?.toFixed(2),
                            });
                        });

                        // ---- Stone & Misc lines ----
                        const stoneLines = [];
                        colorstonedata?.forEach((el) => {
                            stoneLines.push({
                                code: `${el?.IsSolGem === 1 ? "G:" : ""}${el?.ShapeName}`,
                                size: el?.SizeName === "Custom" ? "C:" + el?.CustomSize : el?.SizeName,
                                pcs: el?.Pcs,
                                wt: el?.Wt?.toFixed(3),
                                rate:
                                    formatAmount(
                                        ((el?.Amount / (el?.isRateOnPcs == "1" ? el?.Pcs : el?.Wt)) / R)?.toFixed(2)
                                    ) + (el?.isRateOnPcs == "1" ? "/PC" : ""),
                                amount: formatAmount(el?.Amount / R),
                            });
                        });
                        miscdata?.forEach((el) => {
                            stoneLines.push({
                                code: `${el?.ShapeName?.length !== 0 ? "M : " : ""}${el?.ShapeName}`,
                                size: el?.SizeName === "Custom" ? "C:" + el?.CustomSize : el?.SizeName,
                                pcs: el?.Pcs,
                                wt: el?.Wt?.toFixed(3),
                                rate:
                                    formatAmount(
                                        ((el?.Amount / (el?.isRateOnPcs == "1" ? el?.Pcs : el?.Wt)) / R)?.toFixed(2)
                                    ) + (el?.isRateOnPcs == "1" ? "/PC" : ""),
                                amount: formatAmount(el?.Amount / R),
                            });
                        });

                        // ---- Labour lines ----
                        const labourLines = [];
                        if (e?.GroupJob !== "") {
                            result?.labour
                                ?.filter((el) => el?.GroupjobNo === e?.GroupJob)
                                ?.forEach((el) =>
                                    labourLines.push({
                                        name: el?.name,
                                        rate: formatAmount(el?.MakingUnit),
                                        amount: formatAmount(el?.MakingCharge / R, 2),
                                    })
                                );
                        } else {
                            labourRows.forEach((row) => {
                                if (row.rate !== 0) {
                                    labourLines.push({
                                        name: "Labour",
                                        rate: formatAmount(row.rate),
                                        amount: formatAmount(row.amount / R, 2),
                                    });
                                }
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
                            labourLines.push({
                                name: "Handling",
                                rate: "",
                                amount: formatAmount(e?.TotalDiamondHandling / R),
                            });
                        }

                        const totalAmtJob = (e?.UnitCost + e?.CustomDuty_Amount) / R;

                        return (
                            <React.Fragment key={i}>
                                {/* ---- job detail row ---- */}
                                <tr>
                                    <td rowSpan={2} style={{ ...cellB, ...center }}>{i + 1}</td>

                                    {/* Design */}
                                    <td rowSpan={2} style={{ ...cellB, ...wrap }}>
                                        <div>{e?.designno} &nbsp;&nbsp; {e?.GroupJob !== "" ? e?.GroupJob : e?.SrJobno}</div>
                                        <div style={right}>{e?.MetalColor}</div>
                                        {imgFlag && e?.DesignImage ? (
                                            <div style={center}>
                                                <img
                                                    src={e?.DesignImage}
                                                    alt="design"
                                                    width="80"
                                                    height="80"
                                                    onError={handleImgErr}
                                                />
                                            </div>
                                        ) : null}
                                        {e?.Categoryname !== "" && <div style={{ ...center, fontWeight: "bold" }}>{e?.Categoryname}</div>}
                                        {e?.CertificateNo !== "" && <div style={center}>Certificate# : <b>{e?.CertificateNo}</b></div>}
                                        {e?.HUID !== "" && <div style={center}>HUID : <b>{e?.HUID}</b></div>}
                                        {e?.PO !== "" && <div style={{ ...center, fontWeight: "bold" }}>PO : {e?.PO}</div>}
                                        {e?.Tunch !== "" && <div style={center}>Tunch : <b>{e?.Tunch?.toFixed(3)}</b></div>}
                                        {e?.lineid !== "" && <div style={center}>line id : <b>{e?.lineid}</b></div>}
                                        {e?.Size !== "" && <div style={center}>Size : {e?.Size}</div>}
                                        {e?.grosswt !== "" && (
                                            <div style={{ ...center, fontWeight: "bold" }}>{e?.grosswt?.toFixed(3)} gm Gross</div>
                                        )}
                                    </td>

                                    {/* Diamond */}
                                    <td style={{ ...cellB, ...wrap }}><Stack lines={diaLines} field="code" /></td>
                                    <td style={{ ...cellB, ...center }}><Stack lines={diaLines} field="size" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="pcs" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="wt" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right, fontWeight: "bold" }}><Stack lines={diaLines} field="amount" /></td>

                                    {/* Metal */}
                                    <td style={{ ...cellB, ...wrap }}>
                                        <Stack lines={metalLines} field="q" />
                                        {e?.JobRemark !== "" && (
                                            <>
                                                <div>Remark :</div>
                                                <div style={{ fontWeight: "bold" }}>{e?.JobRemark}</div>
                                            </>
                                        )}
                                    </td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="net" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="pure" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="loss" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right, fontWeight: "bold" }}><Stack lines={metalLines} field="amount" /></td>

                                    {/* Stone & Misc */}
                                    <td style={{ ...cellB, ...wrap }}><Stack lines={stoneLines} field="code" /></td>
                                    <td style={{ ...cellB, ...center }}><Stack lines={stoneLines} field="size" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="pcs" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="wt" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right, fontWeight: "bold" }}><Stack lines={stoneLines} field="amount" /></td>

                                    {/* Labour */}
                                    <td style={{ ...cellB, ...wrap }}><Stack lines={labourLines} field="name" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={labourLines} field="rate" /></td>
                                    <td style={{ ...cellB, ...right }}><Stack lines={labourLines} field="amount" /></td>

                                    {/* Duty */}
                                    <td style={{ ...cellB, ...right, fontWeight: "bold" }}>{formatAmount(e?.CustomDuty_Amount)}</td>

                                    {/* Discount */}
                                    <td style={{ ...cellB, ...right }}>
                                        {e?.DiscountAmt > 0 ? (
                                            <>
                                                {discountDisplay.map((d, k) => (
                                                    <div key={k}><b>{d.label}</b>: {d.value}</div>
                                                ))}
                                                <div>{formatAmount(e?.DiscountAmt)}</div>
                                            </>
                                        ) : (
                                            NB
                                        )}
                                    </td>

                                    {/* Total */}
                                    <td style={{ ...cellB, ...right, fontWeight: "bold" }}>{formatAmount(totalAmtJob)}</td>
                                </tr>

                                {/* ---- per job total row ---- */}
                                <tr>
                                    {/* Diamond totals */}
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.diamonds?.Pcs !== 0 ? e?.totals?.diamonds?.Pcs : NB}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.diamonds?.Wt !== 0 ? e?.totals?.diamonds?.Wt?.toFixed(3) : NB}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.diamonds?.Amount !== 0 ? amt(e?.totals?.diamonds?.Amount) : "0.00"}
                                    </td>

                                    {/* Metal totals */}
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.NetWt !== 0 ? e?.NetWt?.toFixed(3) : NB}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.LossWt !== 0 ? e?.LossWt?.toFixed(3) : NB}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.metal?.Amount !== 0
                                            ? amt(e?.totals?.metal?.Amount + e?.totals?.finding?.Amount)
                                            : NB}
                                    </td>

                                    {/* Stone totals */}
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs !== 0
                                            ? e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs
                                            : NB}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.misc?.IsHSCODE_0_wt + e?.totals?.colorstone?.Wt !== 0
                                            ? (e?.totals?.colorstone?.Wt + e?.totals?.misc?.IsHSCODE_0_wt)?.toFixed(3)
                                            : NB}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount !== 0
                                            ? amt(e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount)
                                            : "0.00"}
                                    </td>

                                    {/* Labour total */}
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor }}>{NB}</td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {extraCharge !== 0 ? formatAmount(finalAmount) : NB}
                                    </td>

                                    {/* Duty / Discount / Total */}
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {formatAmount(e?.CustomDuty_Amount)}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {formatAmount(e?.DiscountAmt / R)}
                                    </td>
                                    <td style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>
                                        {formatAmount(totalAmtJob)}
                                    </td>
                                </tr>
                            </React.Fragment>
                        );
                    })}

                    {/* ---------- Main total ---------- */}
                    <tr>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...center, fontWeight: "bold" }}>Total</td>
                        {/* diamond */}
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{result?.mainTotal?.diamonds?.Pcs}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{result?.mainTotal?.diamonds?.Wt?.toFixed(3)}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{amt(result?.mainTotal?.diamonds?.Amount)}</td>
                        {/* metal */}
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{result?.mainTotal?.NetWt?.toFixed(3)}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>
                            {amt(result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount)}
                        </td>
                        {/* stone */}
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>
                            {result?.mainTotal?.colorstone?.Pcs + result?.mainTotal?.misc?.IsHSCODE_0_pcs}
                        </td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>
                            {(result?.mainTotal?.colorstone?.Wt + result?.mainTotal?.misc?.IsHSCODE_0_wt)?.toFixed(3)}
                        </td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>
                            {amt(result?.mainTotal?.misc?.IsHSCODE_0_amount + result?.mainTotal?.colorstone?.Amount)}
                        </td>
                        {/* labour */}
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead }}>{NB}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{formatAmount(GrandfinalAmount)}</td>
                        {/* duty / discount / total */}
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{formatAmount(TotalDuty, 2)}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>{amt(result?.mainTotal?.DiscountAmt)}</td>
                        <td style={{ ...cellB, ...bgHead, ...right, fontWeight: "bold" }}>
                            {amt(result?.mainTotal?.TotalAmount + result?.mainTotal?.DiscountAmt)}
                        </td>
                    </tr>

                    {/* ---------- Taxes & grand total ---------- */}
                    <tr>
                        <td colSpan={21} rowSpan={1} style={{ borderLeft: B, verticalAlign: "top" }}>
                            {result?.header?.PrintRemark ? (
                                <>
                                    <b>Remarks: </b>
                                    <span dangerouslySetInnerHTML={{ __html: result?.header?.PrintRemark }} />
                                </>
                            ) : (
                                NB
                            )}
                        </td>
                        <td colSpan={3} style={{ ...right }}>{result?.mainTotal?.DiscountAmt !== 0 ? "Total Discount" : NB}</td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>
                            {result?.mainTotal?.DiscountAmt !== 0 ? amt(result?.mainTotal?.DiscountAmt) : NB}
                        </td>
                    </tr>
                    <tr>
                        <td colSpan={21} style={{ borderLeft: B }}>{NB}</td>
                        <td colSpan={3} style={right}>Total Amount</td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>{amt(result?.mainTotal?.TotalAmount)}</td>
                    </tr>
                    {result?.allTaxes?.map((t, i) => (
                        <tr key={i}>
                            <td colSpan={21} style={{ borderLeft: B }}>{NB}</td>
                            <td colSpan={3} style={right}>{t?.name} @ {t?.per}</td>
                            <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(t?.amount)}</td>
                        </tr>
                    ))}
                    <tr>
                        <td colSpan={21} style={{ borderLeft: B }}>{NB}</td>
                        <td colSpan={3} style={right}>
                            {result?.header?.AddLess > 0 ? "Add" : result?.header?.AddLess < 0 ? "Less" : NB}
                        </td>
                        <td colSpan={2} style={{ ...right, borderRight: B }}>
                            {result?.header?.AddLess !== 0 ? amt(result?.header?.AddLess) : NB}
                        </td>
                    </tr>
                    {result?.header?.FreightCharges !== 0 && (
                        <tr>
                            <td colSpan={21} style={{ borderLeft: B }}>{NB}</td>
                            <td colSpan={3} style={right}>{result?.header?.ModeOfDel || NB}</td>
                            <td colSpan={2} style={{ ...right, borderRight: B }}>{amt(result?.header?.FreightCharges)}</td>
                        </tr>
                    )}
                    <tr>
                        <td colSpan={21} style={{ borderLeft: B, borderBottom: B }}>{NB}</td>
                        <td colSpan={3} style={{ ...right, fontWeight: "bold", borderBottom: B }}>Final Amount</td>
                        <td colSpan={2} style={{ ...right, fontWeight: "bold", borderRight: B, borderBottom: B }}>
                            {formatAmount(
                                (result?.mainTotal?.TotalAmount + result?.header?.AddLess + result?.header?.FreightCharges) / R +
                                    result?.allTaxesTotal
                            )}
                        </td>
                    </tr>

                    <tr><td colSpan={colSpanTotal}>{NB}</td></tr>

                    {/* ---------- Summary block ---------- */}
                    <tr>
                        <td colSpan={12} style={{ ...cellB, ...bgColor, ...center, fontWeight: "bold" }}>SUMMARY</td>
                        <td colSpan={6} style={{ ...cellB, ...bgColor, ...center, fontWeight: "bold" }}>Diamond Detail</td>
                        <td colSpan={3} style={{ ...cellB, ...bgColor, ...center, fontWeight: "bold" }}>OTHER DETAILS</td>
                        <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, fontWeight: "bold" }}>Bank Details</td>
                    </tr>
                    {Array.from({ length: sumRows }).map((_, k) => {
                        const w = weights[k];
                        const a = amounts[k];
                        const d = dia[k];
                        const o = other[k];
                        const bk = bank[k];
                        return (
                            <tr key={k}>
                                <td colSpan={3} style={{ borderLeft: B, fontWeight: "bold" }}>{w ? w.l : NB}</td>
                                <td colSpan={3} style={{ ...right, borderRight: B }}>{w ? w.v : NB}</td>
                                <td colSpan={3} style={{ fontWeight: "bold" }}>{a ? a.l : NB}</td>
                                <td colSpan={3} style={{ ...right, borderRight: B }}>{a ? a.v : NB}</td>
                                <td colSpan={4} style={{ fontWeight: "bold" }}>{d ? d.l : NB}</td>
                                <td colSpan={2} style={{ ...right, borderRight: B }}>{d ? d.v : NB}</td>
                                <td colSpan={2} style={{ fontWeight: "bold" }}>{o ? o.l : NB}</td>
                                <td colSpan={1} style={{ ...right, borderRight: B }}>{o ? o.v : NB}</td>
                                <td colSpan={5} style={{ borderRight: B }}>{bk ? bk : NB}</td>
                            </tr>
                        );
                    })}
                    <tr>
                        <td colSpan={6} style={{ border: B, ...bgColor }}>{NB}</td>
                        <td colSpan={3} style={{ borderTop: B, borderBottom: B, ...bgColor, fontWeight: "bold" }}>TOTAL</td>
                        <td colSpan={3} style={{ borderTop: B, borderBottom: B, borderRight: B, ...bgColor, ...right, fontWeight: "bold" }}>
                            {NumberWithCommas(
                                (result?.mainTotal?.TotalAmount + result?.header?.AddLess + result?.header?.FreightCharges) / R +
                                    result?.allTaxesTotal,
                                2
                            )}
                        </td>
                        <td colSpan={6} style={{ border: B, ...bgColor }}>{NB}</td>
                        <td colSpan={3} style={{ border: B, ...bgColor }}>{NB}</td>
                        <td colSpan={5} style={{ border: B, ...bgColor }}>{NB}</td>
                    </tr>

                    {/* ---------- Terms ---------- */}
                    {result?.header?.SalesRepPolicyTermsDescription !== "" && (
                        <>
                            <tr>
                                <td colSpan={colSpanTotal} style={{ fontWeight: "bold" }}>TERMS INCLUDED:</td>
                            </tr>
                            <tr>
                                <td
                                    colSpan={colSpanTotal}
                                    style={{ verticalAlign: "top", ...wrap }}
                                    dangerouslySetInnerHTML={{ __html: result?.header?.SalesRepPolicyTermsDescription }}
                                />
                            </tr>
                        </>
                    )}

                    {/* ---------- Metal type summary + Created / Checked ---------- */}
                    <tr>
                        <td colSpan={3} style={{ ...cellB, ...bgColor, fontWeight: "bold" }}>Metal Type</td>
                        <td colSpan={3} style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>Net Wt (gm)</td>
                        <td colSpan={3} style={{ ...cellB, ...bgColor, ...right, fontWeight: "bold" }}>Metal Amount</td>
                        <td
                            colSpan={9}
                            rowSpan={sortedData.length + 1}
                            style={{ ...cellB, verticalAlign: "bottom", ...center, fontStyle: "italic" }}
                            height={60}
                        >
                            Created By
                        </td>
                        <td
                            colSpan={8}
                            rowSpan={sortedData.length + 1}
                            style={{ ...cellB, verticalAlign: "bottom", ...center, fontStyle: "italic" }}
                        >
                            Checked By
                        </td>
                    </tr>
                    {sortedData.map((m, i) => (
                        <tr key={i}>
                            <td colSpan={3} style={cellB}>{m?.metalType}</td>
                            <td colSpan={3} style={{ ...cellB, ...right }}>{fixedValues(m?.NetWt, 3)}</td>
                            <td colSpan={3} style={{ ...cellB, ...right }}>{NumberWithCommas(m?.MetalAmount / R, 2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    };

    return (
        <>
            {loader ? (
                <Loader />
            ) : msg === "" ? (
                <div>
                    <ReactHTMLTableToExcel
                        id="test-table-xls-button"
                        className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5 d-none"
                        table="table-to-xls"
                        filename={`PackingList3_${result?.header?.InvoiceNo}_${Date.now()}`}
                        sheet="tablexls"
                        buttonText="Download as XLS"
                    />
                    {renderTable()}
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto"> {msg} </p>
            )}
        </>
    );
};

export default PackingListOXExcel;
