import React from "react";
import { useEffect } from "react";
import { useState } from "react";
import {
  apiCall,
  checkMsg,
  fixedValues,
  formatAmount,
  handleImageError,
  isObjectEmpty,
  NumberWithCommas,
  mergeMetals,
  mergeFindings,
  mergedBySeetingRate, mergeFindingsIntoPrimaryMetal
} from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import "../../assets/css/prints/packinglist3.css";
import Button from "./../../GlobalFunctions/Button";
import { OrganizeInvoicePrintData } from "../../GlobalFunctions/OrganizeInvoicePrintData";
import { cloneDeep } from "lodash";
import { MetalShapeNameWiseArr } from "../../GlobalFunctions/MetalShapeNameWiseArr";
import ReactHTMLTableToExcel from "react-html-table-to-excel";

// ---- Excel helpers (module level) ----
const NB = "\u00A0";

const Stack = ({ lines, field }) =>
  lines.length === 0
    ? NB
    : lines.map((l, k) => (
      <div key={k}>
        {l[field] === undefined || l[field] === null || l[field] === "" ? NB : l[field]}
      </div>
    ));

const PackingList3 = ({ token, invoiceNo, printName, urls, evn, ApiVer }) => {
  const [result, setResult] = useState(null);
  const [msg, setMsg] = useState("");
  const [loader, setLoader] = useState(true);
  const [imgFlag, setImgFlag] = useState(true);
  const [isImageWorking, setIsImageWorking] = useState(true);
  const [diamondArr, setDiamondArr] = useState([]);
  const [MetShpWise, setMetShpWise] = useState([]);
  const [notGoldMetalTotal, setNotGoldMetalTotal] = useState(0);
  const [notGoldMetalWtTotal, setNotGoldMetalWtTotal] = useState(0);
  const [secondarySize, setSecondarySize] = useState(false);
  const [processedMetalsWt, setProcessedMetalsWt] = useState([]);
  const [processedMetalsAmount, setProcessedMetalsAmount] = useState([]);
  const [json2Data, setJson2Data] = useState([]);

  useEffect(() => {
    const sendData = async () => {
      try {
        const data = await apiCall(
          token,
          invoiceNo,
          printName,
          urls,
          evn,
          ApiVer
        );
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
      const existingItemIndex = mergedItems.findIndex(
        (el) =>
          el.ShapeName === item.ShapeName &&
          el.QualityName === item.QualityName &&
          el.Colorname === item.Colorname &&
          el.SizeName === item.SizeName &&
          el.Rate === item.Rate
      );

      if (existingItemIndex !== -1) {
        const existingItem = mergedItems[existingItemIndex];

        existingItem.Pcs += item.Pcs || 0;
        existingItem.Wt += item.Wt || 0;
        existingItem.Amount += item.Amount || 0;

        existingItem.Rate = (existingItem.Amount / existingItem.Wt).toFixed(2);  // Average Rate = Total Amount / Total Weight

        existingItem.Amount = (existingItem.Wt * existingItem.Rate).toFixed(2);
      } else {
        mergedItems.push({ ...item });
      }
    });

    return mergedItems;
  };

  const loadData = (data) => {
    let address = data?.BillPrint_Json[0]?.Printlable?.split("\r\n");
    data.BillPrint_Json[0].address = address;

    setJson2Data(data?.BillPrint_Json2);
    const datas = OrganizeInvoicePrintData(
      data?.BillPrint_Json[0],
      data?.BillPrint_Json1,
      data?.BillPrint_Json2
    );

    if (!datas.labour) {
      datas.labour = [];
    }
    if (datas?.resultArray && datas.resultArray.length > 0) {
      datas.resultArray.forEach((item) => {
        if (item?.GroupJob !== '' && item?.metal?.length > 0) {
          const makingChargeUnit = item?.MaKingCharge_Unit;

          if (makingChargeUnit !== 0) {
            if (!datas.labour) {
              datas.labour = [];
            }

            item.metal.forEach((el) => {
              const metalWt = el?.Wt || 0;
              const makingCharge = metalWt * makingChargeUnit;

              // check if a labour entry with the same MakingUnit already exists
              const existing = datas.labour.find(
                (l) => l.MakingUnit === makingChargeUnit
              );

              if (existing) {
                // merge into existing entry
                existing.MetalWt += metalWt;
                existing.MakingCharge += makingCharge;
                existing.NetWt = (existing.NetWt || 0) + (item?.NetWt || 0);

                // keep track of all job numbers merged into this entry
                existing.jobNo = Array.isArray(existing.jobNo)
                  ? [...existing.jobNo, item?.SrJobno || item?.GroupJob]
                  : [existing.jobNo, item?.SrJobno || item?.GroupJob];
              } else {
                const labourObject = {
                  jobNo: item?.SrJobno || item?.GroupJob,
                  GroupjobNo: item?.GroupJob,
                  NetWt: item?.NetWt,
                  name: 'Labour',
                  MakingUnit: makingChargeUnit,
                  MakingCharge: makingCharge,
                  MetalWt: metalWt,
                };
                datas.labour.push(labourObject);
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
        finalArr.push({
          ...a,
        });
      } else {
        let b = cloneDeep(a);
        let find_record = finalArr.findIndex((el) => el?.GroupJob === b?.GroupJob);

        if (find_record === -1) {
          finalArr.push(b);
        } else {
          if (
            finalArr[find_record]?.GroupJob !== finalArr[find_record]?.SrJobno
          ) {
            finalArr[find_record].designno = b?.designno;
            finalArr[find_record].HUID = b?.HUID;
          }

          if (!finalArr[find_record].DesignImage && b?.DesignImage) {
            finalArr[find_record].DesignImage = b?.DesignImage;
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

          finalArr[find_record].diamonds = [
            ...finalArr[find_record]?.diamonds,
            ...b?.diamonds,
          ]?.flat();
          finalArr[find_record].colorstone = [
            ...finalArr[find_record]?.colorstone,
            ...b?.colorstone,
          ]?.flat();
          finalArr[find_record].metal = [
            ...finalArr[find_record]?.metal,
            ...b?.metal,
          ]?.flat();
          finalArr[find_record].misc = [
            ...finalArr[find_record]?.misc,
            ...b?.misc,
          ]?.flat();
          finalArr[find_record].misc_0List = [
            ...finalArr[find_record]?.misc_0List,
            ...b?.misc_0List,
          ]?.flat();
          finalArr[find_record].finding = [
            ...finalArr[find_record]?.finding,
            ...b?.finding,
          ]?.flat();

          // merge values When labels Will be same IN OtherDetails 11/11/2025
          const mergedOtherDetails = [
            ...finalArr[find_record]?.other_details_array,
            ...b?.other_details_array,
          ];

          finalArr[find_record].other_details_array = mergedOtherDetails.reduce(
            (acc, curr) => {
              const existing = acc.find((item) => item.label === curr.label);

              if (existing) {
                existing.amtval += curr.amtval;

                existing.value = (parseFloat(existing.value || 0) + curr.amtval).toFixed(2);
              } else {
                acc.push({ ...curr });
              }

              return acc;
            },
            []
          );

          finalArr[find_record].other_details_array_amount +=
            b?.other_details_array_amount;

          finalArr[find_record].totals.diamonds.Wt += b?.totals?.diamonds?.Wt;
          finalArr[find_record].totals.diamonds.Pcs += b?.totals?.diamonds?.Pcs;
          finalArr[find_record].totals.diamonds.Amount +=
            b?.totals?.diamonds?.Amount;
          finalArr[find_record].totals.diamonds.SettingAmount +=
            b?.totals?.diamonds?.SettingAmount;

          finalArr[find_record].totals.finding.Wt += b?.totals?.finding?.Wt;
          finalArr[find_record].totals.finding.Rate = b?.totals?.finding?.Rate;
          finalArr[find_record].totals.finding.Pcs += b?.totals?.finding?.Pcs;
          finalArr[find_record].totals.finding.Amount +=
            b?.totals?.finding?.Amount;
          finalArr[find_record].totals.finding.SettingAmount +=
            b?.totals?.finding?.SettingAmount;

          finalArr[find_record].totals.colorstone.Wt +=
            b?.totals?.colorstone?.Wt;
          finalArr[find_record].totals.colorstone.Pcs +=
            b?.totals?.colorstone?.Pcs;
          finalArr[find_record].totals.colorstone.Amount +=
            b?.totals?.colorstone?.Amount;
          finalArr[find_record].totals.colorstone.SettingAmount +=
            b?.totals?.colorstone?.SettingAmount;

          finalArr[find_record].totals.misc.Wt += b?.totals?.misc?.Wt;
          finalArr[find_record].totals.misc.Pcs += b?.totals?.misc?.Pcs;
          finalArr[find_record].totals.misc.Amount += b?.totals?.misc?.Amount;
          finalArr[find_record].totals.misc.SettingAmount +=
            b?.totals?.misc?.SettingAmount;

          finalArr[find_record].totals.misc.IsHSCODE_0_amount +=
            b?.totals?.misc?.IsHSCODE_0_amount;
          finalArr[find_record].totals.misc.IsHSCODE_0_pcs +=
            b?.totals?.misc?.IsHSCODE_0_pcs;
          finalArr[find_record].totals.misc.IsHSCODE_0_wt +=
            b?.totals?.misc?.IsHSCODE_0_wt;

          finalArr[find_record].totals.metal.Amount += b?.totals?.metal?.Amount;
          finalArr[find_record].totals.metal.Wt += b?.totals?.metal?.Wt;
          finalArr[find_record].totals.metal.Pcs += b?.totals?.metal?.Pcs;

          finalArr[find_record].totals.metal.IsNotPrimaryMetalAmount +=
            b?.totals?.metal?.IsNotPrimaryMetalAmount;
          finalArr[find_record].totals.metal.IsNotPrimaryMetalPcs +=
            b?.totals?.metal?.IsNotPrimaryMetalPcs;
          finalArr[find_record].totals.metal.IsNotPrimaryMetalSettingAmount +=
            b?.totals?.metal?.IsNotPrimaryMetalSettingAmount;
          finalArr[find_record].totals.metal.IsNotPrimaryMetalWt +=
            b?.totals?.metal?.IsNotPrimaryMetalWt;

          finalArr[find_record].totals.metal.IsPrimaryMetalAmount +=
            b?.totals?.metal?.IsPrimaryMetalAmount;
          finalArr[find_record].totals.metal.IsPrimaryMetalPcs +=
            b?.totals?.metal?.IsPrimaryMetalPcs;
          finalArr[find_record].totals.metal.IsPrimaryMetalSettingAmount +=
            b?.totals?.metal?.IsPrimaryMetalSettingAmount;
          finalArr[find_record].totals.metal.IsPrimaryMetalWt +=
            b?.totals?.metal?.IsPrimaryMetalWt;
        }
      }
    });

    finalArr.forEach((find_record) => {
      // Only merge if GroupJob is present
      if (find_record?.GroupJob !== "") {
        // Merge and calculate the colorstone and misc_0List
        find_record.colorstone = mergeItemsAndCalculate(find_record.colorstone);
        find_record.misc_0List = mergeItemsAndCalculate(find_record.misc_0List);
      }
    });
    datas.resultArray = finalArr;

    let darr = [];
    let darr2 = [];
    let darr3 = [];
    let darr4 = [];

    datas?.resultArray?.forEach((e) => {
      let met2 = [];
      e?.metal?.forEach((a) => {
        if (e?.GroupJob !== "") {
          let obj = { ...a };
          obj.GroupJob = e?.GroupJob;
          met2?.push(obj);
        }
      });

      let met3 = [];
      met2?.forEach((a) => {
        let findrec = met3?.findIndex(
          (el) => el?.StockBarcode === el?.GroupJob
        );
        if (findrec === -1) {
          met3?.push(a);
        } else {
          met3[findrec].Wt += a?.Wt;
        }
      });

      if (e?.GroupJob === "") {
        return;
      } else {
        e.metal = met3;
      }
    });

    datas?.json2?.forEach((el) => {
      if (el?.MasterManagement_DiamondStoneTypeid === 1) {
        if (el?.ShapeName?.toLowerCase() === "rnd") {
          darr.push(el);
        } else {
          darr2.push(el);
        }
      }
    });

    const processMetalsWt = (resultArray) => {
      const metalsData = resultArray
        ?.flatMap(el => el?.metal || [])
        ?.filter(m => m?.IsPrimaryMetal === 0)
        ?.map(m => {
          const size = Number(m.SizeName) || 0;
          const wt = Number(m.Wt) || 0;
          const calc = (size * wt) / 100;

          return {
            ...m,
            SizeName: size,
            calculatedValue: parseFloat(calc.toFixed(3)),
          };
        });

      const grouped = metalsData?.reduce((acc, m) => {
        const key = `${m.ShapeName}_${m.QualityName}_${m.Colorname}`;
        if (!acc[key]) {
          acc[key] = {
            ShapeName: m.ShapeName,
            QualityName: m.QualityName,
            Colorname: m.Colorname,
            MergedWt: 0,
          };
        }
        acc[key].MergedWt += m.calculatedValue || 0;
        return acc;
      }, {});

      return Object.values(grouped);
    };
    const processedWt = processMetalsWt(datas?.resultArray);
    setProcessedMetalsWt(processedWt);

    const processMetalsAmount = (resultArray) => {
      const metalsData = resultArray?.flatMap((job) => {
        const primaryMetal = job?.metal?.find((m) => m?.IsPrimaryMetal === 1);
        const nonPrimaryMetals = job?.metal?.filter((m) => m?.IsPrimaryMetal !== 1);

        if (!primaryMetal || !nonPrimaryMetals?.length) return [];

        return nonPrimaryMetals.map((m) => {
          const wt = Number(m.Wt) || 0;
          const calculatedValue = (primaryMetal.Rate || 0) * wt;

          return {
            ...m,
            Wt: wt,
            Rate: primaryMetal.Rate || 0,
            calculatedValue: parseFloat(calculatedValue.toFixed(3)),
          };
        });
      });

      const grouped = metalsData?.reduce((acc, m) => {
        const key = `${m.ShapeName}_${m.QualityName}_${m.Colorname}`;
        if (!acc[key]) {
          acc[key] = {
            ShapeName: m.ShapeName,
            QualityName: m.QualityName,
            Colorname: m.Colorname,
            totalWt: 0,
            totalAmount: 0,
          };
        }
        acc[key].totalWt += m.Wt || 0; // sum Wt if needed
        acc[key].totalAmount += m.calculatedValue || 0;
        return acc;
      }, {});

      return Object.values(grouped).map((g) => ({
        ...g,
        totalAmount: parseFloat(g.totalAmount.toFixed(3)), // round to 3 decimals
      }));
    };
    const processedAmount = processMetalsAmount(datas?.resultArray);
    setProcessedMetalsAmount(processedAmount);

    setResult(datas);

    darr?.forEach((a) => {
      let aobj = cloneDeep(a);
      let findrec = darr3?.findIndex(
        (al) =>
          al?.ShapeName === aobj?.ShapeName &&
          al?.Colorname === aobj?.Colorname &&
          al?.QualityName === aobj?.QualityName
      );
      if (findrec === -1) {
        darr3.push(aobj);
      } else {
        darr3[findrec].Wt += a?.Wt;
        darr3[findrec].Pcs += a?.Pcs;
      }
    });

    let obj_ = {
      ShapeName: "OTHERS",
      QualityName: "",
      Colorname: "",
      Wt: 0,
      Pcs: 0,
    };
    darr2?.forEach((a) => {
      obj_.Wt += a?.Wt;
      obj_.Pcs += a?.Pcs;
    });

    darr4 = [...darr3, obj_];

    setDiamondArr(darr4);

    let met_shp_arr = MetalShapeNameWiseArr(datas?.json2);

    setMetShpWise(met_shp_arr);
    let tot_met = 0;
    let tot_met_wt = 0;
    met_shp_arr?.forEach((e) => {
      tot_met += e?.Amount;
      tot_met_wt += e?.metalfinewt;
    });
    setNotGoldMetalTotal(tot_met);
    setNotGoldMetalWtTotal(tot_met_wt);
  };

  const handleImgShow = () => {
    if (imgFlag) setImgFlag(false);
    else {
      setImgFlag(true);
    }
  };
  const handleSize = () => {
    if (secondarySize) setSecondarySize(false);
    else {
      setSecondarySize(true);
    }
  };

  const handleImageErrors = () => {
    setIsImageWorking(false);
  };

  // ---- Excel export trigger ----
  const handleExcelExport = () => {
    const btn = document.getElementById("packinglist3-xls-button");
    if (btn) btn.click();
  };

  function PrintableText({ result }) {
    const htmlContent = result?.header?.Printlable?.replace(/\n/g, '<br />');

    return (
      <div
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    );
  }

  const totalMakingAmount = result?.resultArray?.reduce((acc, e) => {

    const weight = e?.GroupJob !== ''
      ? (e?.totals?.metal?.Wt - e?.totals?.metal?.IsNotPrimaryMetalWt)
      : e?.totals?.metal?.Wt;

    const calculation = e?.MakingChargeOnid == 4
      ? e?.MaKingCharge_Unit
      : e?.MakingAmount;

    return acc + (calculation || 0);

  }, 0);


  const totalMetalSummaryAmount = result?.resultArray?.reduce((totalAcc, item) => {
    const primaryMetal = item?.metal?.find(m => m?.IsPrimaryMetal === 1);
    const primaryRate = primaryMetal?.Rate || 0;

    const itemTotal = item?.metal?.reduce((acc, m) => {
      const rateToUse = primaryRate;
      const amount = (m?.Wt || 0) * (rateToUse || 0);
      return acc + amount;
    }, 0);

    return totalAcc + itemTotal;
  }, 0);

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

  console.log("TCL: result", result)

  const goldTotalAmount = result?.json2
    ?.filter((e) => e?.ShapeName?.toUpperCase() === "GOLD")
    ?.reduce((sum, e) => sum + (e?.Amount || 0), 0);

  const calcFinalAmount = (e) => {
    const secondaryMetals = e?.metal?.filter((m) => m?.IsPrimaryMetal === 0) || [];

    // decide: merge into one labour row, or show two separate rows
    const labourRows = (() => {
      const rateA = e?.MaKingCharge_Unit || 0;
      const amountA = e?.MakingAmount || 0;

      const rows = [{ rate: rateA, amount: amountA || 0 }];

      for (const metal of secondaryMetals) {
        const rateB = metal?.SettingRate;
        const amountB = metal?.SettingAmount || 0;

        // loose compare, per spec — switch to Number(existing.rate) === Number(rateB) for strict numeric matching
        const existingRow = rows.find((row) => row.rate == rateB);

        if (existingRow) {
          existingRow.amount += amountB;
        } else {
          rows.push({ rate: rateB, amount: amountB });
        }
      }

      return rows;
    })();

    const labourTotal = labourRows.reduce((sum, row) => sum + (row.amount || 0), 0);

    const extraCharge =
      (e?.OtherCharges || 0) +
      (e?.TotalDiamondHandling || 0) +
      (e?.totals?.misc?.IsHSCODE_1_amount || 0) +
      (e?.totals?.misc?.IsHSCODE_2_amount || 0) +
      (e?.totals?.misc?.IsHSCODE_3_amount || 0) +
      (e?.totals?.diamonds?.SettingAmount || 0) +
      (e?.totals?.colorstone?.SettingAmount || 0) +
      (e?.totals?.finding?.SettingAmount || 0) +
      (
        e?.GroupJob !== ""
          ? (e?.MaKingCharge_Unit || 0) * (e?.totals?.metal?.Wt || 0)
          : labourTotal
      );

    return extraCharge / (result?.header?.CurrencyExchRate || 1);
  };

  const GrandfinalAmount =
    result?.resultArray?.reduce((sum, e) => sum + calcFinalAmount(e), 0) || 0;

  // =====================================================================
  // ===================== EXCEL TABLE (hidden) ==========================
  // =====================================================================
  const renderExcelTable = () => {
    const R = result?.header?.CurrencyExchRate || 1;
    const amt = (v) => formatAmount((v || 0) / R);

    const B = "1px solid #000";
    const bgColor = { backgroundColor: "#F5F5F5" };
    const bgHead = { backgroundColor: "#E8E8E8" };
    const cellB = { border: B, verticalAlign: "top" };
    const right = { textAlign: "right" };
    const center = { textAlign: "center" };
    const wrap = { wordBreak: "break-word", overflowWrap: "break-word", wordWrap: "break-word" };
    const bold = { fontWeight: "bold" };
    const tb = { ...cellB, ...bgColor };

    // Columns: Sr(1) Design(1) Diamond(6) Metal(5) Stone&Misc(6) Labour(3) Total(1)
    const N = 23;

    const labourRowsOf = (e) => {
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

    const extraChargeOf = (e) => {
      const labourRows = labourRowsOf(e);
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

    const getFirstNumber = (val) => {
      if (!val) return 0;
      const match = String(val).match(/[\d.]+/);
      return match ? parseFloat(match[0]) : 0;
    };

    // ---------- summary lists ----------
    const weights = [];
    MetalData?.forEach((e) => weights.push({ l: `FINE ${e?.ShapeName}`, v: `${fixedValues(e?.TotalPureWt, 3)} gm` }));
    weights.push({ l: "GROSS WT", v: `${result?.mainTotal?.grosswt?.toFixed(3)} gm` });
    weights.push({ l: "NET WT", v: `${(result?.mainTotal?.NetWt + result?.mainTotal?.LossWt)?.toFixed(3)} gm` });
    weights.push({ l: "LOSSS WT", v: `${result?.mainTotal?.LossWt?.toFixed(3)} gm` });
    weights.push({
      l: "DIAMOND WT",
      v: `${NumberWithCommas(result?.mainTotal?.diamonds?.Pcs - result?.mainTotal?.solitaire?.Pcs, 0)} / ${NumberWithCommas(result?.mainTotal?.diamonds?.Wt - result?.mainTotal?.solitaire?.Wt, 3)} cts`,
    });
    weights.push({
      l: "STONE WT",
      v: `${result?.mainTotal?.colorstone?.Pcs - result?.mainTotal?.gemstone?.Pcs} / ${(result?.mainTotal?.colorstone?.Wt - result?.mainTotal?.gemstone?.Wt)?.toFixed(3)} cts`,
    });
    weights.push({
      l: "SOLITAIRE WT",
      v: `${result?.mainTotal?.solitaire?.Pcs} / ${result?.mainTotal?.solitaire?.Wt?.toFixed(3)} cts`,
    });
    weights.push({
      l: "GEMSTONE WT",
      v: `${result?.mainTotal?.gemstone?.Pcs} / ${result?.mainTotal?.gemstone?.Wt?.toFixed(3)} cts`,
    });
    weights.push({
      l: "MISC WT",
      v: `${result?.mainTotal?.misc?.Pcs} / ${result?.mainTotal?.misc?.Wt?.toFixed(3)} gm`,
    });

    const amounts = [];
    MetalData?.forEach((e) => amounts.push({ l: e?.ShapeName, v: NumberWithCommas(e?.TotalAmount / R, 2) }));
    amounts.push({ l: "DIAMOND", v: amt(result?.mainTotal?.diamonds?.Amount - result?.mainTotal?.solitaire?.Amount) });
    amounts.push({ l: "SOLITAIRE", v: amt(result?.mainTotal?.solitaire?.Amount) });
    amounts.push({ l: "GEMSTONE", v: amt(result?.mainTotal?.gemstone?.Amount) });
    amounts.push({ l: "CST", v: amt(result?.mainTotal?.colorstone?.Amount - result?.mainTotal?.gemstone?.Amount) });
    amounts.push({ l: "MISC", v: amt(result?.mainTotal?.misc?.IsHSCODE_0_amount) });
    amounts.push({
      l: "MAKING",
      v: amt(totalMakingAmount + result?.mainTotal?.diamonds?.SettingAmount + result?.mainTotal?.colorstone?.SettingAmount),
    });
    amounts.push({
      l: "OTHER",
      v: formatAmount(
        result?.mainTotal?.OtherCharges || 0 +
        result?.mainTotal?.TotalDiamondHandling || 0 +
        result?.mainTotal?.misc?.IsHSCODE_1_amount || 0 +
        result?.mainTotal?.misc?.IsHSCODE_3_amount || 0, 2
      ),
    });
    amounts.push({ l: result?.header?.AddLess >= 0 ? "ADD" : "LESS", v: amt(result?.header?.AddLess) });

    const diaList = (diamondArr || [])
      .filter((e) => e?.Pcs !== 0 && e?.Wt !== 0)
      .map((e) => ({
        l: `${e?.ShapeName} ${e?.QualityName} ${e?.Colorname}`,
        v: `${e?.Pcs} / ${e?.Wt?.toFixed(3)} cts`,
      }));

    const otherList = [{ l: "RATE IN 24KT", v: NumberWithCommas(result?.header?.MetalRate24K, 2) }];
    result?.header?.BrokerageDetails?.forEach((e) => otherList.push({ l: e?.label, v: e?.value }));

    const sumRows = Math.max(weights.length, amounts.length, diaList.length, otherList.length);
    const grandTotalText = formatAmount(
      (result?.mainTotal?.TotalAmount + result?.header?.AddLess + result?.header?.FreightCharges) / R +
      result?.allTaxesTotal
    );

    // ---------- bill / ship / right blocks ----------
    const clean = (arr) => arr.filter((x) => x !== undefined && x !== null && String(x).trim() !== "");
    const billLines = clean([
      result?.header?.lblBillTo,
      result?.header?.customerfirmname,
      result?.header?.customerAddress2,
      result?.header?.customerAddress1,
      result?.header?.customerAddress3,
      `${result?.header?.customercity1 || ""}${result?.header?.customerpincode || ""}`,
      result?.header?.customeremail1,
      result?.header?.vat_cst_pan,
      `${result?.header?.Cust_CST_STATE || ""}-${result?.header?.Cust_CST_STATE_No || ""}`,
    ]);
    const shipLines = clean([
      "Ship To,",
      result?.header?.customerfirmname,
      ...(result?.header?.Printlable !== "" ? String(result?.header?.Printlable || "").split(/\r?\n/) : []),
    ]);
    const rightLines = [
      { l: "BILL NO : ", v: result?.header?.InvoiceNo },
      { l: "DATE : ", v: result?.header?.EntryDate },
      { l: `${result?.header?.HSN_No_Label || ""} : `, v: result?.header?.HSN_No },
    ];
    const custRows = Math.max(billLines.length, shipLines.length, rightLines.length);

    const createdSpan = Math.floor(N / 2);
    const checkedSpan = N - createdSpan;

    return (
      <table id="packinglist3-table-to-xls" style={{ borderCollapse: "collapse" }}>
        <tbody>
          {/* ---------- Header ---------- */}
          <tr>
            <td colSpan={N} style={{ ...bold, fontSize: "16px", ...bgHead }}>
              {result?.header?.PrintHeadLabel ?? "PACKING LIST"}
            </td>
          </tr>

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
            return (
              <tr key={`bs-${k}`}>
                <td colSpan={8} style={{ borderLeft: B, borderRight: B, ...top, ...bottom, ...wrap, fontWeight: k === 1 ? "bold" : "normal" }}>
                  {billLines[k] ?? NB}
                </td>
                <td colSpan={8} style={{ borderRight: B, ...top, ...bottom, ...wrap, fontWeight: k === 1 ? "bold" : "normal" }}>
                  {shipLines[k] ?? NB}
                </td>
                <td colSpan={N - 16} style={{ borderRight: B, ...top, ...bottom }}>
                  {rightLines[k] ? (<><b>{rightLines[k].l}</b>{rightLines[k].v}</>) : NB}
                </td>
              </tr>
            );
          })}

          <tr><td colSpan={N}>{NB}</td></tr>

          {/* ---------- Table head ---------- */}
          <tr>
            <th rowSpan={2} width={30} style={{ ...cellB, ...bgHead, ...center }}>Sr</th>
            <th rowSpan={2} width={150} style={{ ...cellB, ...bgHead, ...center }}>Design</th>
            <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Diamond</th>
            <th colSpan={5} style={{ ...cellB, ...bgHead, ...center }}>Metal</th>
            <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Stone &amp; Misc</th>
            <th colSpan={3} style={{ ...cellB, ...bgHead, ...center }}>Labour &amp; Other Charges</th>
            <th rowSpan={2} width={90} style={{ ...cellB, ...bgHead, ...center }}>Total Amount</th>
          </tr>
          <tr>
            <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
            <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
            <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Quality</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Gwt</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>N + L</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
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
            const extraCharge = extraChargeOf(e);
            const finalAmount = extraCharge / R;
            const labourRows = labourRowsOf(e);

            const mergedMetals = mergeMetals(e?.metal);
            const mergedFindings = mergeFindings(e?.finding);
            const { findings: finalFindings, metals: finalMetals } =
              mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals, false);

            // ---- Diamond lines ----
            const diaLines = (e?.diamonds || [])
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
                code: `${el?.IsSolGem === 1 ? "S:" : ""}${el?.ShapeName} ${el?.QualityName} ${el?.Colorname} (${el?.LotNo})`,
                size: secondarySize
                  ? el?.SecondarySize
                  : el?.SizeName?.toLowerCase() === "custom"
                    ? `C:${el?.CustomSize}`
                    : el?.SizeName,
                pcs: el?.Pcs,
                wt: el?.Wt?.toFixed(3),
                rate: formatAmount(el?.Rate),
                amount: formatAmount(el?.Amount / R),
              }));

            // ---- Metal lines (same conditions as print) ----
            const metalLines = [];
            finalMetals?.forEach((el) => {
              const isChainOrHook =
                e?.specialFinding?.FindingTypename?.toLowerCase()?.includes("chain") ||
                e?.specialFinding?.FindingTypename?.toLowerCase()?.includes("hook");

              const matchingFinding = e?.finding?.find(
                (finding) => finding?.ShapeName?.toLowerCase() === el?.ShapeName?.toLowerCase()
              );

              const totalMetalWeight = e?.metal?.reduce((acc, metal) => {
                if (matchingFinding && metal?.ShapeName?.toLowerCase() === matchingFinding?.ShapeName?.toLowerCase()) {
                  return acc + (metal?.Wt || 0);
                }
                return acc;
              }, 0);

              let weight = isChainOrHook
                ? (e?.NetWt - e?.finding_customer_wt)?.toFixed(3)
                : (el?.Wt - e?.finding_customer_wt - e?.LossWt)?.toFixed(3);

              if (e?.GroupJob !== "") {
                const findingToExclude = e?.finding?.find((finding) => finding?.StockBarcode !== e?.GroupJob);
                if (findingToExclude) {
                  weight = (totalMetalWeight - findingToExclude?.Wt)?.toFixed(3);
                } else {
                  weight = e?.metal?.reduce((acc, metal) => acc + (metal?.Wt || 0), 0).toFixed(3);
                }
              }

              const rate = el?.Rate?.toFixed(2);
              const grossWeight = e?.grosswt?.toFixed(3);
              const shapeAndQuality = `${el?.ShapeName || "Unknown Shape"} ${el?.QualityName || "Unknown Quality"}`;

              if (e?.GroupJob !== "" && e?.GroupJob === el?.StockBarcode) {
                const WtMRate = (weight * rate)?.toFixed(2);
                const isAmtNotLess = WtMRate > e?.totals?.metal?.Amount;
                const firstElementWt = e?.metal?.[0]?.Wt;
                const isAmtLess = WtMRate < e?.totals?.metal?.Amount;

                const FindingAmt = e?.finding?.map((data) => {
                  if (e?.GroupJob !== "" && e?.GroupJob !== data?.StockBarcode) {
                    const primaryMetal = e?.metal?.filter((m) => m?.IsPrimaryMetal === 1)[0];
                    const metalRate = primaryMetal?.Rate;
                    const FAmount = data?.Wt * metalRate;
                    return FAmount?.toFixed(2);
                  } else {
                    return data?.Amount ? data?.Amount.toFixed(2) : "0.00";
                  }
                });
                const totalFindingAmt = FindingAmt?.reduce((acc, curr) => acc + (parseFloat(curr) || 0), 0);

                const SecondaryMetalAmounts = e?.metal?.map((m) =>
                  m?.StockBarcode !== m?.GroupJob && m?.IsPrimaryMetal === 0 ? m?.Wt * m?.Rate : 0
                );
                const totalSecondaryMetalAmt = SecondaryMetalAmounts?.reduce((acc, a) => acc + a, 0);

                metalLines.push({
                  q: shapeAndQuality,
                  gwt: grossWeight,
                  nl: weight,
                  rate,
                  amount:
                    e?.GroupJob !== "" && e?.finding?.length === 0
                      ? e?.totals?.metal?.Amount?.toFixed(2)
                      : isAmtNotLess
                        ? (firstElementWt * rate)?.toFixed(2)
                        : isAmtLess
                          ? (e?.totals?.metal?.Amount - (totalFindingAmt + totalSecondaryMetalAmt))?.toFixed(2)
                          : WtMRate,
                });
              } else if (e?.GroupJob !== "" && el?.IsPrimaryMetal === 0) {
                metalLines.push({
                  q: shapeAndQuality,
                  gwt: "",
                  nl: fixedValues(el?.Weight - e?.LossWt, 3),
                  rate,
                  amount: (el?.Amount / R)?.toFixed(2),
                });
              } else if (e?.GroupJob === "") {
                metalLines.push({
                  q: shapeAndQuality,
                  gwt: el?.IsPrimaryMetal == 1 ? grossWeight : "",
                  nl: el?.Weight?.toFixed(3) || 0,
                  rate: parseFloat(rate) !== 0 ? rate : "",
                  amount: (el?.Amount / R)?.toFixed(2),
                });
              }
            });

            // Findings
            const primaryRate = e?.metal?.filter((m) => m?.IsPrimaryMetal === 1)[0]?.Rate;
            finalFindings?.forEach((data) => {
              metalLines.push({
                q: e?.GroupJob !== "" ? "FINDING ACCESSORIES" : data?.FindingTypename + " " + data?.QualityName,
                gwt: "",
                nl: data?.Wt?.toFixed(3),
                rate: e?.GroupJob !== "" ? primaryRate?.toFixed(2) : data?.Rate?.toFixed(2),
                amount:
                  e?.GroupJob !== ""
                    ? ((primaryRate * (parseFloat(data?.Wt) / R) || 0))?.toFixed(2)
                    : (data?.Amount / R)?.toFixed(2),
              });
            });

            // Loss
            if (e?.LossWt !== 0) {
              metalLines.push({
                q: "Loss",
                gwt: `${e?.LossPer?.toFixed(3)} %`,
                nl: e?.LossWt?.toFixed(3),
                rate: e?.metal_rate?.toFixed(2),
                amount: e?.LossAmt?.toFixed(2),
              });
            }

            // ---- Stone & Misc lines ----
            const stoneLines = [];
            e?.colorstone?.forEach((el) => {
              stoneLines.push({
                code: `${el?.IsSolGem === 1 ? "G:" : ""}${el?.ShapeName} ${el?.QualityName} ${el?.Colorname}`,
                size: secondarySize ? el?.SecondarySize : el?.SizeName,
                pcs: el?.Pcs,
                wt: el?.Wt?.toFixed(3),
                rate: formatAmount(el?.Rate),
                amount: formatAmount(el?.Amount / R),
              });
            });
            e?.misc_0List?.forEach((el) => {
              stoneLines.push({
                code: `${el?.ShapeName?.length !== 0 ? "M : " : ""}${el?.ShapeName} ${el?.QualityName}`,
                size: secondarySize ? el?.SecondarySize : el?.SizeName,
                pcs: el?.Pcs,
                wt: el?.Wt?.toFixed(3),
                rate: formatAmount(el?.Rate),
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
            if (e?.TotalDiamondHandling !== 0) {
              labourLines.push({ name: "Handling", rate: "", amount: formatAmount(e?.TotalDiamondHandling / R) });
            }

            // Metal N+L total
            const nlTot =
              e?.GroupJob !== ""
                ? e?.NetWt + e?.LossWt
                : e?.totals?.metal?.Weight + e?.totals?.finding?.Wt;

            const unitCostText = formatAmount(e?.UnitCost / R);

            return (
              <React.Fragment key={i}>
                {/* ---- detail row ---- */}
                <tr>
                  <td rowSpan={2} style={{ ...cellB, ...center }}>{i + 1}</td>

                  <td rowSpan={2} style={{ ...cellB, ...wrap }}>
                    <div>{e?.designno} &nbsp;&nbsp; {e?.GroupJob !== "" ? e?.GroupJob : e?.SrJobno}</div>
                    <div style={right}>{e?.MetalColor}</div>
                    {imgFlag && e?.DesignImage ? (
                      <div style={center}>
                        <img src={e?.DesignImage} alt="design" width="80" height="80" onError={(ev) => handleImageError(ev)} />
                      </div>
                    ) : null}
                    {e?.CertificateNo !== "" && <div style={center}>Certificate# : <b>{e?.CertificateNo}</b></div>}
                    {e?.HUID !== "" && <div style={center}>HUID : <b>{e?.HUID}</b></div>}
                    {e?.PO !== "" && <div style={{ ...center, ...bold }}>PO : {e?.PO}</div>}
                    {e?.lineid !== "" && <div style={center}>{e?.lineid}</div>}
                    {e?.Tunch !== "" && <div style={center}>Tunch : <b>{e?.Tunch?.toFixed(3)}</b></div>}
                    {e?.LotNo !== "" && <div style={center}>LotNo : <b>{e?.LotNo}</b></div>}
                    {e?.Size !== "" && <div style={center}>Size : {e?.Size}</div>}
                    {e?.grosswt !== "" && <div style={{ ...center, ...bold }}>{e?.grosswt?.toFixed(3)} gm Gross</div>}
                  </td>

                  {/* Diamond */}
                  <td style={{ ...cellB, ...wrap }}><Stack lines={diaLines} field="code" /></td>
                  <td style={{ ...cellB, ...center }}><Stack lines={diaLines} field="size" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="pcs" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="wt" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="rate" /></td>
                  <td style={{ ...cellB, ...right, ...bold }}><Stack lines={diaLines} field="amount" /></td>

                  {/* Metal */}
                  <td style={{ ...cellB, ...wrap }}>
                    <Stack lines={metalLines} field="q" />
                    {e?.JobRemark !== "" && (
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
                  <td style={{ ...cellB, ...right, ...bold }}>{unitCostText}</td>
                </tr>

                {/* ---- per job total row ---- */}
                <tr>
                  {/* Diamond totals */}
                  <td style={tb}>{NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.diamonds?.Pcs !== 0 ? e?.totals?.diamonds?.Pcs : NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.diamonds?.Wt !== 0 ? e?.totals?.diamonds?.Wt?.toFixed(3) : NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.diamonds?.Amount !== 0 ? amt(e?.totals?.diamonds?.Amount) : "0.00"}
                  </td>

                  {/* Metal totals */}
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.grosswt !== 0 ? e?.grosswt?.toFixed(3) : NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{nlTot !== 0 ? nlTot?.toFixed(3) : NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.metal?.Amount !== 0 ? amt(e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) : NB}
                  </td>

                  {/* Stone totals */}
                  <td style={tb}>{NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs !== 0
                      ? e?.totals?.misc?.IsHSCODE_0_pcs + e?.totals?.colorstone?.Pcs
                      : NB}
                  </td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.misc?.IsHSCODE_0_wt + e?.totals?.colorstone?.Wt !== 0
                      ? (e?.totals?.colorstone?.Wt + e?.totals?.misc?.IsHSCODE_0_wt)?.toFixed(3)
                      : NB}
                  </td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount !== 0
                      ? amt(e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount)
                      : "0.00"}
                  </td>

                  {/* Labour total */}
                  <td style={tb}>{NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{extraCharge !== 0 ? formatAmount(finalAmount) : NB}</td>

                  {/* Total */}
                  <td style={{ ...tb, ...right, ...bold }}>{unitCostText}</td>
                </tr>
              </React.Fragment>
            );
          })}

          {/* ---------- Main total ---------- */}
          <tr>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...center, ...bold }}>Total</td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{result?.mainTotal?.diamonds?.Pcs}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{result?.mainTotal?.diamonds?.Wt?.toFixed(3)}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{amt(result?.mainTotal?.diamonds?.Amount)}</td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{result?.mainTotal?.grosswt?.toFixed(3)}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {(result?.mainTotal?.NetWt + result?.mainTotal?.LossWt)?.toFixed(3)}
            </td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {amt(result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount)}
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
              {amt(result?.mainTotal?.misc?.IsHSCODE_0_amount + result?.mainTotal?.colorstone?.Amount)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{formatAmount(GrandfinalAmount, 2)}</td>

            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {amt(result?.mainTotal?.TotalAmount + result?.mainTotal?.DiscountAmt)}
            </td>
          </tr>

          {/* ---------- Taxes & grand total ---------- */}
          {result?.mainTotal?.DiscountAmt !== 0 && (
            <tr>
              <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>Total Discount</td>
              <td colSpan={2} style={{ ...right, borderRight: B }}>{amt(result?.mainTotal?.DiscountAmt)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
            <td colSpan={3} style={right}>Total Amount</td>
            <td colSpan={2} style={{ ...right, borderRight: B }}>{amt(result?.mainTotal?.TotalAmount)}</td>
          </tr>
          {result?.allTaxes?.map((t, i) => (
            <tr key={`tax-${i}`}>
              <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>{t?.name} @ {t?.per}</td>
              <td colSpan={2} style={{ ...right, borderRight: B }}>{formatAmount(t?.amount)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
            <td colSpan={3} style={right}>
              {result?.header?.AddLess > 0 ? "Add" : result?.header?.AddLess < 0 ? "Less" : NB}
            </td>
            <td colSpan={2} style={{ ...right, borderRight: B }}>
              {result?.header?.AddLess !== 0 ? amt(result?.header?.AddLess) : NB}
            </td>
          </tr>
          {result?.header?.FreightCharges !== 0 && (
            <tr>
              <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>{result?.header?.ModeOfDel || NB}</td>
              <td colSpan={2} style={{ ...right, borderRight: B }}>{amt(result?.header?.FreightCharges)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={N - 5} style={{ borderLeft: B, borderBottom: B }}>{NB}</td>
            <td colSpan={3} style={{ ...right, ...bold, borderBottom: B }}>Final Amount</td>
            <td colSpan={2} style={{ ...right, ...bold, borderRight: B, borderBottom: B }}>
              {grandTotalText}
            </td>
          </tr>

          <tr><td colSpan={N}>{NB}</td></tr>

          {/* ---------- Summary block ---------- */}
          <tr>
            <td colSpan={8} style={{ ...cellB, ...bgColor, ...center, ...bold }}>SUMMARY</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>Diamond Detail</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>OTHER DETAILS</td>
            {result?.header?.PrintRemark !== "" ? (
              <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>Remark</td>
            ) : (
              <td colSpan={5}>{NB}</td>
            )}
          </tr>
          {Array.from({ length: sumRows }).map((_, k) => {
            const w = weights[k];
            const a = amounts[k];
            const dd = diaList[k];
            const o = otherList[k];
            return (
              <tr key={`sum-${k}`}>
                <td colSpan={2} style={{ borderLeft: B, ...bold }}>{w ? w.l : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{w ? w.v : NB}</td>
                <td colSpan={2} style={bold}>{a ? a.l : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{a ? a.v : NB}</td>
                <td colSpan={3} style={bold}>{dd ? dd.l : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{dd ? dd.v : NB}</td>
                <td colSpan={3} style={bold}>{o ? o.l : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{o ? o.v : NB}</td>
                {k === 0 && result?.header?.PrintRemark !== "" ? (
                  <td
                    colSpan={5}
                    rowSpan={sumRows + 1}
                    style={{ ...cellB, ...wrap }}
                    dangerouslySetInnerHTML={{ __html: result?.header?.PrintRemark }}
                  />
                ) : k === 0 ? (
                  <td colSpan={5} rowSpan={sumRows + 1}>{NB}</td>
                ) : null}
              </tr>
            );
          })}
          <tr>
            <td colSpan={4} style={{ ...cellB, ...bgColor }}>{NB}</td>
            <td colSpan={2} style={{ borderTop: B, borderBottom: B, ...bgColor, ...bold }}>TOTAL</td>
            <td colSpan={2} style={{ borderTop: B, borderBottom: B, borderRight: B, ...bgColor, ...right, ...bold }}>
              {grandTotalText}
            </td>
            <td colSpan={5} style={{ ...cellB, ...bgColor }}>{NB}</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor }}>{NB}</td>
          </tr>

          {/* ---------- Created / Checked ---------- */}
          <tr>
            <td
              colSpan={createdSpan}
              style={{ ...cellB, verticalAlign: "bottom", ...center, fontStyle: "italic" }}
              height={60}
            >
              Created By
            </td>
            <td
              colSpan={checkedSpan}
              style={{ ...cellB, verticalAlign: "bottom", ...center, fontStyle: "italic" }}
            >
              Checked By
            </td>
          </tr>

          {/* ---------- Terms ---------- */}
          {result?.header?.SalesRepPolicyTermsDescription !== "" && (
            <>
              <tr><td colSpan={N} style={bold}>TERMS INCLUDED:</td></tr>
              <tr>
                <td
                  colSpan={N}
                  style={{ verticalAlign: "top", ...wrap }}
                  dangerouslySetInnerHTML={{ __html: result?.header?.SalesRepPolicyTermsDescription }}
                />
              </tr>
            </>
          )}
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
          <div className="container_pcls">
            {/* print btn and flag */}
            <div className=" d-flex align-items-center justify-content-end my-5 whole_none_pcl3">
              <div className="px-2">
                <input
                  type="checkbox"
                  onChange={handleSize}
                  value={secondarySize}
                  checked={secondarySize}
                  id="size"
                />
                <label htmlFor="size" className="user-select-none mx-1">
                  Show Secondary Size
                </label>
              </div>
              <div className="px-2">
                <input
                  type="checkbox"
                  onChange={handleImgShow}
                  value={imgFlag}
                  checked={imgFlag}
                  id="imgshow"
                />
                <label htmlFor="imgshow" className="user-select-none mx-1">
                  With Image
                </label>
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
            <div className="headText_pcls">
              {result?.header?.PrintHeadLabel ?? "PACKING LIST"}
            </div>

            {/* comapny header */}
            <div className="d-flex justify-content-between align-items-center px-1 com_fs_pcl3">
              <div>
                <div className="fs_16_pcls fw-bold py-1">
                  {result?.header?.CompanyFullName}
                </div>
                <div>{result?.header?.CompanyAddress}</div>
                <div>{result?.header?.CompanyAddress2}</div>
                <div>
                  {result?.header?.CompanyCity}-{result?.header?.CompanyPinCode}
                  ,{result?.header?.CompanyState}(
                  {result?.header?.CompanyCountry})
                </div>
                <div>T {result?.header?.CompanyTellNo}</div>
                <div>
                  {result?.header?.CompanyEmail} |&nbsp;
                  {result?.header?.CompanyWebsite}
                </div>
                <div>
                  {result?.header?.Company_VAT_GST_No} |{" "}
                  {result?.header?.Company_CST_STATE} -{" "}
                  {result?.header?.Company_CST_STATE_No} | PAN -{" "}
                  {result?.header?.Com_pannumber}
                </div>
              </div>
              <div>
                {isImageWorking && (
                  <img
                    src={result?.header?.PrintLogo}
                    alt="#companylogo"
                    className="companylogo_pcls"
                    onError={handleImageErrors}
                  />
                )}
              </div>
            </div>

            {/* customer header */}
            <div className="d-flex  mt-1 brall_pcls brall_pcls ">
              <div
                className="bright_pcls p-1 com_fs_pcl3"
                style={{ width: "35%" }}
              >
                <div>{result?.header?.lblBillTo}</div>
                <div className="fs_14_pcls fw-bold">
                  {result?.header?.customerfirmname}
                </div>
                <div>{result?.header?.customerAddress2}</div>
                <div>{result?.header?.customerAddress1}</div>
                {result?.header?.customerAddress3 !== "" && (<div>{result?.header?.customerAddress3}</div>)}
                <div>
                  {result?.header?.customercity1}
                  {result?.header?.customerpincode}
                </div>
                <div>{result?.header?.customeremail1}</div>
                <div>{result?.header?.vat_cst_pan}</div>
                <div>
                  {result?.header?.Cust_CST_STATE}-
                  {result?.header?.Cust_CST_STATE_No}
                </div>
              </div>
              <div
                className="bright_pcls p-1 com_fs_pcl3"
                style={{ width: "35%" }}
              >
                <div>Ship To,</div>
                <div className="fs_14_pcls fw-bold">
                  {result?.header?.customerfirmname}
                </div>
                {result?.header?.Printlable !== "" && (<div><PrintableText result={result} /></div>)}
              </div>
              <div className="p-1 com_fs_pcl3" style={{ width: "30%" }}>
                <div className="d-flex align-items-center">
                  <div className="fw-bold billbox_pcls">BILL NO </div>
                  <div>{result?.header?.InvoiceNo}</div>
                </div>
                <div className="d-flex align-items-center">
                  <div className="fw-bold billbox_pcls">DATE </div>
                  <div>{result?.header?.EntryDate}</div>
                </div>
                <div className="d-flex align-items-center">
                  <div className="fw-bold billbox_pcls">
                    {result?.header?.HSN_No_Label}{" "}
                  </div>
                  <div>{result?.header?.HSN_No}</div>
                </div>
              </div>
            </div>

            {/* table */}
            <div className="mt-1 ">
              {/* table head */}
              <div
                className="d-flex thead_pcls bbottom_pcls tb_fs_pcls"
                style={{
                  borderTop: "1px solid black",
                  borderLeft: "1px solid black",
                  borderRight: "1px solid black",
                }}
              >
                <div className="col1_pcls centerall_pcls bright_pcls">Sr</div>
                <div className="col2_pcls centerall_pcls bright_pcls">
                  Design
                </div>
                <div className="col3_pcls bright_pcls">
                  <div className="w-100 centerall_pcls bbottom_pcls">
                    Diamond
                  </div>
                  <div className="d-flex w-100">
                    <div className="dcol1_pcls centerall_pcls bright_pcls">
                      Code
                    </div>
                    <div className="dcol2_pcls centerall_pcls bright_pcls">
                      Size
                    </div>
                    <div className="dcol3_pcls centerall_pcls bright_pcls">
                      Pcs
                    </div>
                    <div className="dcol4_pcls centerall_pcls bright_pcls">
                      Wt
                    </div>
                    <div className="dcol5_pcls centerall_pcls bright_pcls">
                      Rate
                    </div>
                    <div className="dcol6_pcls centerall_pcls">Amount</div>
                  </div>
                </div>
                <div className="col4_pcls bright_pcls">
                  <div className="w-100 centerall_pcls bbottom_pcls">Metal</div>
                  <div className="d-flex w-100">
                    <div className="mcol1_pcls centerall_pcls bright_pcls">
                      Quality
                    </div>
                    <div className="mcol1_pcls centerall_pcls bright_pcls">
                      Gwt
                    </div>
                    <div className="mcol1_pcls centerall_pcls bright_pcls">
                      N + L
                    </div>
                    <div className="mcol1_pcls centerall_pcls bright_pcls">
                      Rate
                    </div>
                    <div className="mcol1_pcls centerall_pcls ">Amount</div>
                  </div>
                </div>
                <div className="col5_pcls bright_pcls">
                  <div className="w-100 centerall_pcls bbottom_pcls">
                    Stone & Misc
                  </div>
                  <div className="d-flex w-100">
                    <div className="dcol1_pcls centerall_pcls bright_pcls">
                      Code
                    </div>
                    <div className="dcol2_pcls centerall_pcls bright_pcls">
                      Size
                    </div>
                    <div className="dcol3_pcls centerall_pcls bright_pcls">
                      Pcs
                    </div>
                    <div className="dcol4_pcls centerall_pcls bright_pcls">
                      Wt
                    </div>
                    <div className="dcol5_pcls centerall_pcls bright_pcls">
                      Rate
                    </div>
                    <div className="dcol6_pcls centerall_pcls">Amount</div>
                  </div>
                </div>
                <div className="col6_pcls bright_pcls">
                  <div className="centerall_pcls w-100 bbottom_pcls">
                    Labour & Other Charges
                  </div>
                  <div className="d-flex w-100">
                    <div className="lcol1_pcls centerall_pcls bright_pcls">
                      Charges
                    </div>
                    <div className="lcol1_pcls centerall_pcls bright_pcls">
                      Rate
                    </div>
                    <div className="lcol1_pcls centerall_pcls">Amount</div>
                  </div>
                </div>
                <div className="col7_pcls centerall_pcls">Total Amount</div>
              </div>

              {/* table rows */}
              {result?.resultArray?.map((e, i) => {
                const mergedMetals = mergeMetals(e?.metal);
                const mergedFindings = mergeFindings(e?.finding);
                const mergedBySettingRate = mergedBySeetingRate(mergedFindings);
                const totalSetAmt = mergedFindings.reduce((sum, item) => {
                  return sum + (Number(item?.SettingAmount) || 0);
                }, 0);

                // labourTotal
                // find the secondary (non-primary) metal row
                const secondaryMetals = e?.metal?.filter((m) => m?.IsPrimaryMetal === 0) || [];

                // decide: merge into one labour row, or show two separate rows
                const labourRows = (() => {
                  const rateA = e?.MaKingCharge_Unit;
                  const amountA = e?.MakingAmount;

                  const rows = [{ rate: rateA, amount: amountA || 0 }];

                  for (const metal of secondaryMetals) {
                    const rateB = metal?.SettingRate;
                    const amountB = metal?.SettingAmount || 0;

                    // loose compare, per spec — switch to Number(existing.rate) === Number(rateB) for strict numeric matching
                    const existingRow = rows.find((row) => row.rate == rateB);

                    if (existingRow) {
                      existingRow.amount += amountB;
                    } else {
                      rows.push({ rate: rateB, amount: amountB });
                    }
                  }

                  return rows;
                })();

                const labourTotal = labourRows.reduce((sum, row) => sum + (row.amount || 0), 0);

                console.log("TCL: labourTotal", labourTotal)

                const extraCharge =
                  (e?.OtherCharges || 0) +
                  (e?.TotalDiamondHandling || 0) +
                  (e?.totals?.misc?.IsHSCODE_1_amount || 0) +
                  (e?.totals?.misc?.IsHSCODE_2_amount || 0) +
                  (e?.totals?.misc?.IsHSCODE_3_amount || 0) +
                  (e?.totals?.diamonds?.SettingAmount || 0) +
                  (e?.totals?.colorstone?.SettingAmount || 0) +
                  (e?.totals?.finding?.SettingAmount || 0) +
                  (
                    e?.GroupJob !== ""
                      ? (e?.MaKingCharge_Unit || 0) *
                      ((e?.totals?.metal?.Wt || 0))
                      :
                      labourTotal
                  );

                const finalAmount =
                  extraCharge / (result?.header?.CurrencyExchRate || 1);

                const { findings: finalFindings, metals: finalMetals } =
                  mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals, false);

                return (
                  <div
                    className="d-flex tbody_pcls bbottom_pcls tb_fs_pcls pbia_pcl3 border-top"
                    style={{
                      borderLeft: "1px solid black",
                      borderRight: "1px solid black",
                    }}
                    key={i}
                  >
                    <div className="col1_pcls d-flex justify-content-center align-items-start bright_pcls pt-1">
                      {i + 1}
                    </div>

                    {/* Design */}
                    <div className="col2_pcls start_top_pcls flex-column bright_pcls pt-1">
                      <div className="d-flex flex-wrap justify-content-between align-items-center w-100 text-break pdl_pcls pdr_pcls">
                        <div>{e?.designno}</div>
                        <div>{e?.GroupJob !== "" ? e?.GroupJob : e?.SrJobno}</div>
                      </div>
                      <div className="d-flex flex-wrap justify-content-end w-100 text-break pdr_pcls">
                        {e?.MetalColor}
                      </div>
                      {imgFlag ? (
                        <div>
                          <img
                            src={e?.DesignImage}
                            onError={(e) => handleImageError(e)}
                            alt="design"
                            className="designimg_pcls"
                          />
                        </div>
                      ) : (
                        ""
                      )}
                      {e?.CertificateNo !== "" && (
                        <div className="centerall_pcls text-break w-100">
                          Certificate# :{" "}
                          <span className="fw-bold">{e?.CertificateNo}</span>
                        </div>
                      )}
                      {e?.HUID !== "" && (
                        <div className="centerall_pcls w-100 text-break">
                          HUID : <span className="fw-bold">{e?.HUID}</span>
                        </div>
                      )}
                      {e?.PO !== "" && (
                        <div className="centerall_pcls w-100 fw-bold text-break">
                          PO : {e?.PO}
                        </div>
                      )}
                      {e?.lineid !== "" && (
                        <div className="centerall_pcls w-100 text-break">
                          {e?.lineid}
                        </div>
                      )}
                      {e?.Tunch !== "" && (
                        <div className="centerall_pcls w-100 text-break">
                          Tunch :{" "}
                          <span className="fw-bold">
                            {e?.Tunch?.toFixed(3)}
                          </span>
                        </div>
                      )}
                      {e?.LotNo !== "" && (
                        <div className="centerall_pcls w-100 text-break">
                          LotNo :{" "}
                          <span className="fw-bold">
                            {e?.LotNo}
                          </span>
                        </div>
                      )}
                      {e?.Size !== "" && (
                        <div className="centerall_pcls w-100 text-break">
                          <span className="">Size : {e?.Size}</span>
                        </div>
                      )}
                      {e?.grosswt !== "" && (
                        <div className="centerall_pcls text-break w-100 fw-bold">
                          {e?.grosswt?.toFixed(3)} gm{" "}
                          <span className="fw-normal">&nbsp;Gross</span>
                        </div>
                      )}
                    </div>

                    {/* Diamond */}
                    <div className="col3_pcls d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {e?.diamonds
                          ?.slice()
                          ?.sort((a, b) => {
                            const aCustom = a?.SizeName?.toLowerCase() === "custom";
                            const bCustom = b?.SizeName?.toLowerCase() === "custom";

                            // Normal first
                            if (aCustom && !bCustom) return 1;
                            if (!aCustom && bCustom) return -1;

                            const getFirstNumber = (val) => {
                              if (!val) return 0;
                              const match = val.match(/[\d.]+/); // extract first numeric part
                              return match ? parseFloat(match[0]) : 0;
                            };

                            // Normal size ascending
                            if (!aCustom && !bCustom) {
                              return getFirstNumber(a?.SizeName) - getFirstNumber(b?.SizeName);
                            }

                            // Custom size descending
                            return getFirstNumber(b?.CustomSize) - getFirstNumber(a?.CustomSize);
                          })
                          ?.map((el, ind) => (
                            <div className="d-flex w-100" key={ind}>
                              <div className="dcol1_pcls spbrWord start_center_pcls pdl_pcls">
                                {el?.IsSolGem === 1 ? "S:" : ""}
                                {el?.ShapeName + " " + el?.QualityName + " " + el?.Colorname} <br />({el?.LotNo})
                              </div>

                              <div className="dcol2_pcls start_center_pcls pdl_pcls">
                                {secondarySize
                                  ? el?.SecondarySize
                                  : el?.SizeName?.toLowerCase() === "custom"
                                    ? `C:${el?.CustomSize}`
                                    : el?.SizeName}
                              </div>

                              <div className="dcol3_pcls end_pcls pdr_pcls">
                                {el?.Pcs}
                              </div>

                              <div className="dcol4_pcls end_pcls pdr_pcls">
                                {el?.Wt?.toFixed(3)}
                              </div>

                              <div className="dcol5_pcls end_pcls pdr_pcls" style={{ textAlign: "right" }}>
                                {formatAmount(el?.Rate)}
                              </div>

                              <div className="dcol6_pcls end_pcls pdr_pcls fw-bold">
                                {formatAmount(el?.Amount / result?.header?.CurrencyExchRate)}
                              </div>
                            </div>
                          ))}
                      </div>
                      <div className="d-flex w-100 btop_pcls bg_pcls fw-bold">
                        <div className="dcol1_pcls">&nbsp;</div>
                        <div className="dcol2_pcls"></div>
                        <div className="dcol3_pcls end_pcls pdr_pcls">
                          {e?.totals?.diamonds?.Pcs !== 0 &&
                            e?.totals?.diamonds?.Pcs}
                        </div>
                        <div className="dcol4_pcls end_pcls pdr_pcls">
                          {e?.totals?.diamonds?.Wt !== 0 &&
                            e?.totals?.diamonds?.Wt?.toFixed(3)}
                        </div>
                        <div
                          className="end_pcls pdr_pcls"
                          style={{ width: "37%" }}
                        >
                          {e?.totals?.diamonds?.Amount !== 0 ?
                            formatAmount(
                              e?.totals?.diamonds?.Amount /
                              result?.header?.CurrencyExchRate
                            ) : "0.00"}
                        </div>
                      </div>
                    </div>

                    {/* Metal */}
                    <div className="col4_pcls d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {finalMetals?.map((el, ind) => {

                          // ************************ Counting & Conditions ************************
                          const isChainOrHook = e?.specialFinding?.FindingTypename?.toLowerCase()?.includes("chain") ||
                            e?.specialFinding?.FindingTypename?.toLowerCase()?.includes("hook");

                          const matchingFinding = e?.finding?.find(finding =>
                            finding?.ShapeName?.toLowerCase() === el?.ShapeName?.toLowerCase()
                          );

                          const totalMetalWeight = e?.metal?.reduce((acc, metal) => {
                            if (matchingFinding && metal?.ShapeName?.toLowerCase() === matchingFinding?.ShapeName?.toLowerCase()) {
                              return acc + (metal?.Wt || 0);
                            }
                            return acc;
                          }, 0);

                          let weight = isChainOrHook
                            ? (e?.NetWt - e?.finding_customer_wt)?.toFixed(3)
                            : (el?.Wt - e?.finding_customer_wt - e?.LossWt)?.toFixed(3);

                          if (e?.GroupJob !== '') {
                            const findingToExclude = e?.finding?.find(finding => finding?.StockBarcode !== e?.GroupJob);

                            if (findingToExclude) {
                              weight = (totalMetalWeight - findingToExclude?.Wt)?.toFixed(3);
                            } else {
                              weight = e?.metal?.reduce((acc, metal) => acc + (metal?.Wt || 0), 0).toFixed(3);
                            }
                          }

                          const amount = isChainOrHook
                            ? ((e?.NetWt * e?.metal_rate) / result?.header?.CurrencyExchRate)?.toFixed(2)
                            : ((el?.Wt * el?.Rate) - e?.LossAmt)?.toFixed(2);

                          const rate = el?.Rate?.toFixed(2);

                          const grossWeight = e?.grosswt?.toFixed(3);

                          const shapeAndQuality = `${el?.ShapeName || 'Unknown Shape'} ${el?.QualityName || 'Unknown Quality'}`;
                          // ************************ Counting & Conditions ************************

                          if (e?.GroupJob !== '' && e?.GroupJob === el?.StockBarcode) { // When Group Job Then Only Show Primary Job's Metal Name

                            const WtMRate = (weight * rate)?.toFixed(2);

                            const isAmtNotLess = WtMRate > e?.totals?.metal?.Amount;

                            const firstElementWt = e?.metal?.[0]?.Wt;

                            const isAmtLess = WtMRate < e?.totals?.metal?.Amount;

                            const FindingAmt = e?.finding?.map((data) => {
                              if (e?.GroupJob !== '' && e?.GroupJob !== data?.StockBarcode) {
                                const primaryMetal = e?.metal?.filter((m) => m?.IsPrimaryMetal === 1)[0];

                                const metalRate = primaryMetal?.Rate;

                                const FWT = data?.Wt;

                                const FAmount = FWT * metalRate

                                return FAmount?.toFixed(2)
                              } else {
                                return data?.Amount ? data?.Amount.toFixed(2) : "0.00";
                              }
                            });

                            const totalFindingAmt = FindingAmt?.reduce((acc, curr) => acc + (parseFloat(curr) || 0), 0);

                            const SecondaryMetalAmounts = e?.metal?.map((el) =>
                              el?.StockBarcode !== el?.GroupJob && el?.IsPrimaryMetal === 0
                                ? el?.Wt * el?.Rate
                                : 0
                            );

                            const totalSecondaryMetalAmt = SecondaryMetalAmounts?.reduce((acc, amt) => acc + amt, 0);

                            return (
                              <div className="d-flex w-100" key={ind}>
                                <div className="mcol1_pcls spbrWord start_center_pcls pdl_pcls">
                                  {shapeAndQuality}
                                </div>
                                <div className="mcol2_pcls end_pcls pdr_pcls">
                                  {grossWeight}
                                </div>
                                <div className="mcol3_pcls end_pcls pdr_pcls">
                                  {e?.GroupJob !== '' && e?.GroupJob === el?.StockBarcode ? weight : el?.Weight?.toFixed(3) || 0}
                                </div>
                                <div className="mcol4_pcls end_pcls pdr_pcls">
                                  {rate}
                                </div>
                                <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                                  {e?.GroupJob !== '' && e?.finding?.length === 0
                                    ? e?.totals?.metal?.Amount?.toFixed(2)
                                    : isAmtNotLess
                                      ? (firstElementWt * rate)?.toFixed(2)
                                      : isAmtLess
                                        ? (e?.totals?.metal?.Amount - (totalFindingAmt + totalSecondaryMetalAmt))?.toFixed(2)
                                        : WtMRate
                                  }
                                </div>
                              </div>
                            );
                          } else if (e?.GroupJob !== '' && el?.IsPrimaryMetal === 0) { // When Group Job and MultiMetal Then That Time Secondary Metal From Here 
                            return (
                              <div className="d-flex w-100" key={ind}>
                                <div className="start_center_pcls mcol1_pcls spbrWord pdl_pcls">
                                  {shapeAndQuality}
                                </div>
                                <div className="mcol2_pcls end_pcls pdr_pcls"></div>
                                <div className="mcol3_pcls end_pcls pdr_pcls">
                                  {fixedValues(el?.Weight - e?.LossWt, 3)}
                                </div>
                                <div className="mcol4_pcls end_pcls pdr_pcls">
                                  {rate}
                                </div>
                                <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                                  {(el?.Amount / result?.header?.CurrencyExchRate)?.toFixed(2)}
                                </div>
                              </div>
                            );
                          }
                          else if (e?.GroupJob === '') {
                            // No Group Job, That Time Only Primary Metal To Show
                            return (
                              <div className="d-flex w-100" key={ind}>
                                <div className="pdl_pcls spbrWord mcol1_pcls start_center_pcls">
                                  {shapeAndQuality}
                                </div>
                                <div className="mcol2_pcls end_pcls pdr_pcls">
                                  {el?.IsPrimaryMetal == 1 ? grossWeight : ""}
                                </div>
                                <div className="mcol3_pcls end_pcls pdr_pcls">
                                  {el?.Weight?.toFixed(3) || 0}
                                </div>
                                <div className="mcol4_pcls end_pcls pdr_pcls">
                                  {parseFloat(rate) !== 0 ? rate : ""}
                                </div>
                                <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                                  {(el?.Amount / result?.header?.CurrencyExchRate)?.toFixed(2)}
                                </div>
                              </div>
                            );
                          } else {
                            return (<></>);
                          }
                        })}

                        {/* Finding */}

                        {console.log("TCL: finalFindings", finalFindings)}
                        <div style={{ margin: "0px 2px" }}>
                          {finalFindings?.map((data, index) => (
                            <React.Fragment key={index}>

                              <div style={{ display: "flex" }}>
                                <div style={{ width: "40%" }}>
                                  <p className="spbrWord">
                                    {e?.GroupJob !== '' ? "FINDING ACCESSORIES" : data?.FindingTypename + " " + data?.QualityName}
                                  </p>
                                </div>
                                <div
                                  style={{
                                    width: "14.50%",
                                    display: "flex",
                                    justifyContent: "flex-end",
                                  }}
                                >
                                  <p>{data?.Wt?.toFixed(3)}</p>
                                </div>
                                <div
                                  style={{
                                    width: "22%",
                                    display: "flex",
                                    justifyContent: "flex-end",
                                  }}
                                >
                                  <p>
                                    {e?.GroupJob !== ''
                                      ? e?.metal
                                        ?.filter((m) => m?.IsPrimaryMetal === 1)[0]
                                        ?.Rate?.toFixed(2)
                                      : data?.Rate?.toFixed(2)
                                    }
                                  </p>
                                </div>
                                <div
                                  style={{
                                    width: "23.50%",
                                    display: "flex",
                                    justifyContent: "flex-end",
                                    fontWeight: "bold",
                                  }}
                                >
                                  <p>
                                    {e?.GroupJob !== ''
                                      ? ((e?.metal
                                        ?.filter((m) => m?.IsPrimaryMetal === 1)[0]
                                        ?.Rate * (parseFloat(data?.Wt) / result?.header?.CurrencyExchRate) || 0))?.toFixed(2)
                                      : (data?.Amount / result?.header?.CurrencyExchRate)?.toFixed(2)
                                    }
                                  </p>
                                </div>
                              </div>

                            </React.Fragment>
                          ))}
                        </div>

                        {/* Loss */}
                        {e?.LossWt !== 0 && (
                          <div className="d-flex w-100 pt-1">
                            <div className="mcol1_pcls start_center_pcls pdl_pcls" style={{ width: "15%" }}>
                              Loss
                            </div>
                            <div className="mcol2_pcls end_pcls pdr_pcls" style={{ width: "22%" }}>
                              {e?.LossPer?.toFixed(3)} %
                            </div>
                            <div className="mcol3_pcls end_pcls pdr_pcls">
                              {e?.LossWt?.toFixed(3)}
                            </div>
                            <div className="mcol4_pcls end_pcls pdr_pcls">
                              {e?.metal_rate?.toFixed(2)}
                            </div>
                            <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                              {
                                e?.LossAmt?.toFixed(2) // / result?.header?.CurrencyExchRate 10/11/2025
                              }
                            </div>
                          </div>
                        )}

                        {/* Remark */}
                        {e?.JobRemark !== "" && (
                          <div className=" w-100 pt-2">
                            <div className="ps-1 start_center_pcls ">
                              Remark :
                            </div>
                            <div className="ps-1 fw-bold start_center_pcls ">
                              {e?.JobRemark}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Per Job Total */}
                      <div className="d-flex w-100 btop_pcls bg_pcls fw-bold">
                        <div className="mcol1_pcls ">&nbsp;</div>
                        <div className="mcol2_pcls end_pcls pdr_pcls">
                          {e?.grosswt !== 0 && e?.grosswt?.toFixed(3)}
                        </div>
                        <div className="mcol3_pcls end_pcls pdr_pcls">

                          {e?.GroupJob !== '' ? e?.NetWt + e?.LossWt !== 0 &&
                            (e?.NetWt + e?.LossWt)?.toFixed(3) : e?.totals?.metal?.Weight + e?.totals?.finding?.Wt !== 0 &&
                          (e?.totals?.metal?.Weight + e?.totals?.finding?.Wt)?.toFixed(3)}

                        </div>
                        <div
                          className="end_pcls pdr_pcls"
                          style={{ width: "45%" }}
                        >
                          {e?.totals?.metal?.Amount !== 0 &&
                            formatAmount(
                              (e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) /
                              result?.header?.CurrencyExchRate
                            )}
                        </div>
                      </div>
                    </div>

                    {/* Stone & Misc */}
                    <div className="col5_pcls  d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {e?.colorstone?.map((el, ind) => {
                          return (
                            <div className="d-flex w-100" key={ind}>
                              <div className="dcol1_pcls spbrWord start_center_pcls pdl_pcls">
                                {el?.IsSolGem === 1 ? "G:" : ""}
                                {el?.ShapeName +
                                  " " +
                                  el?.QualityName +
                                  " " +
                                  el?.Colorname}
                              </div>
                              <div className="dcol2_pcls start_center_pcls pdl_pcls">
                                {secondarySize
                                  ? el?.SecondarySize
                                  : el?.SizeName}
                              </div>
                              <div className="dcol3_pcls end_pcls pdr_pcls">
                                {el?.Pcs}
                              </div>
                              <div className="dcol4_pcls end_pcls pdr_pcls">
                                {el?.Wt?.toFixed(3)}
                              </div>
                              <div className="dcol5_pcls end_pcls pdr_pcls">
                                {formatAmount(el?.Rate)}
                              </div>
                              <div className="dcol6_pcls end_pcls pdr_pcls fw-bold">
                                {formatAmount(
                                  el?.Amount / result?.header?.CurrencyExchRate
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {e?.misc_0List?.map((el, ind) => {
                          return (
                            <div className="d-flex w-100" key={ind}>
                              <div className="dcol1_pcls spbrWord start_center_pcls pdl_pcls">
                                {el?.ShapeName?.length !== 0 && "M : "}
                                {el?.ShapeName + " " + el?.QualityName}
                              </div>
                              <div className="dcol2_pcls start_center_pcls pdl_pcls">
                                {secondarySize
                                  ? el?.SecondarySize
                                  : el?.SizeName}
                              </div>
                              <div className="dcol3_pcls end_pcls pdr_pcls">
                                {el?.Pcs}
                              </div>
                              <div className="dcol4_pcls end_pcls pdr_pcls">
                                {el?.Wt?.toFixed(3)}
                              </div>
                              <div className="dcol5_pcls end_pcls pdr_pcls">
                                {formatAmount(el?.Rate)}
                              </div>
                              <div className="dcol6_pcls end_pcls pdr_pcls fw-bold">
                                {formatAmount(
                                  el?.Amount / result?.header?.CurrencyExchRate
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="d-flex w-100 btop_pcls bg_pcls fw-bold">
                        <div className="dcol1_pcls">&nbsp;</div>
                        <div className="dcol2_pcls"></div>
                        <div className="dcol3_pcls end_pcls pdr_pcls">
                          {e?.totals?.misc?.IsHSCODE_0_pcs +
                            e?.totals?.colorstone?.Pcs !==
                            0 &&
                            e?.totals?.misc?.IsHSCODE_0_pcs +
                            e?.totals?.colorstone?.Pcs}
                        </div>
                        <div className="dcol4_pcls end_pcls pdr_pcls">
                          {e?.totals?.misc?.IsHSCODE_0_wt +
                            e?.totals?.colorstone?.Wt !==
                            0 &&
                            (
                              e?.totals?.colorstone?.Wt +
                              e?.totals?.misc?.IsHSCODE_0_wt
                            )?.toFixed(3)}
                        </div>
                        <div
                          className="end_pcls pdr_pcls"
                          style={{ width: "37%" }}
                        >
                          {formatAmount(e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount !== 0 &&
                            ((e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount) / result?.header?.CurrencyExchRate)
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Labour & Other Charges */}
                    <div className="col6_pcls  d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {e?.GroupJob !== "" ? (
                          result?.labour?.filter((el) => el?.GroupjobNo === e?.GroupJob)?.map((el) => (
                            <div className="d-flex w-100">
                              <div className="lcol1_pcls start_center_pcls pdl_pcls">
                                {el?.name}
                              </div>
                              <div className="lcol1_pcls end_pcls pdr_pcls">
                                {formatAmount(el?.MakingUnit)}
                              </div>
                              <div className="lcol1_pcls end_pcls pdr_pcls">
                                {formatAmount(el?.MakingCharge / result?.header?.CurrencyExchRate, 2)}
                              </div>
                            </div>
                          ))
                        ) : (
                          labourRows.map((row, idx) => (
                            row.rate !== 0 && (
                              <div className="d-flex w-100" key={idx}>
                                <div className="lcol1_pcls start_center_pcls pdl_pcls">
                                  Labour
                                </div>
                                <div className="lcol1_pcls end_pcls pdr_pcls">
                                  {formatAmount(row.rate)}
                                </div>
                                <div className="lcol1_pcls end_pcls pdr_pcls">
                                  {formatAmount(row.amount / result?.header?.CurrencyExchRate, 2)}
                                </div>
                              </div>

                            )

                          ))

                        )}

                        {e?.other_details_array?.map((ele, inds) => {
                          return (
                            <div className="d-flex w-100" key={inds}>
                              <div className="w-75 spbrWord start_center_pcls pdl_pcls text-break">
                                {ele?.label}
                              </div>
                              <div className="w-25 end_pcls pdr_pcls">
                                {ele?.value}
                              </div>
                            </div>
                          );
                        })}
                        {e?.misc_1List?.map((ele, inds) => {
                          return (
                            <>
                              {ele?.Amount !== 0 && (
                                <div className="d-flex w-100" key={inds}>
                                  <div className="w-50 spbrWord start_center_pcls pdl_pcls text-break">
                                    {ele?.ShapeName}
                                  </div>
                                  <div className="w-50 end_pcls pdr_pcls">
                                    {formatAmount(
                                      ele?.Amount /
                                      result?.header?.CurrencyExchRate
                                    )}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })}
                        {e?.misc_2List?.map((ele, inds) => {
                          return (
                            <>
                              {ele?.Amount !== 0 && (
                                <div className="d-flex w-100" key={inds}>
                                  <div className="w-50 spbrWord start_center_pcls pdl_pcls text-break">
                                    {ele?.ShapeName}
                                  </div>
                                  <div className="w-50 end_pcls pdr_pcls">
                                    {formatAmount(
                                      ele?.Amount /
                                      result?.header?.CurrencyExchRate
                                    )}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })}
                        {e?.misc_3List?.map((ele, inds) => {
                          return (
                            <>
                              {ele?.Amount !== 0 && (
                                <div className="d-flex w-100" key={inds}>
                                  <div className="w-50 spbrWord start_center_pcls pdl_pcls text-break">
                                    {ele?.ShapeName}
                                  </div>
                                  <div className="w-50 end_pcls pdr_pcls">
                                    {formatAmount(
                                      ele?.Amount /
                                      result?.header?.CurrencyExchRate
                                    )}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })}
                        {e?.totals?.diamonds?.SettingAmount +
                          e?.totals?.colorstone?.SettingAmount !==
                          0 && (
                            <div className="d-flex w-100">
                              <div className="w-50 start_center_pcls pdl_pcls text-break">
                                Setting
                              </div>
                              <div className="w-50 end_pcls pdr_pcls">
                                {formatAmount(
                                  (e?.totals?.diamonds?.SettingAmount +
                                    e?.totals?.colorstone?.SettingAmount) /
                                  result?.header?.CurrencyExchRate
                                )}
                              </div>
                            </div>
                          )}


                        {e?.TotalDiamondHandling !== 0 && (
                          <div className="d-flex w-100">
                            <div className="w-50 start_center_pcls pdl_pcls">
                              Handling
                            </div>
                            <div className="w-50 end_pcls pdr_pcls">
                              {formatAmount(
                                e?.TotalDiamondHandling /
                                result?.header?.CurrencyExchRate
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="d-flex w-100 btop_pcls bg_pcls fw-bold">
                        <div className="w-100 end_pcls pdr_pcls">
                          &nbsp;
                          {extraCharge !== 0 && formatAmount(finalAmount)}
                        </div>
                      </div>
                    </div>

                    {/* Total Amount */}
                    <div className="col7_pcls   d-flex flex-column justify-content-between">
                      <div className="start_pcls pdr_pcls fw-bold">
                        {formatAmount(
                          e?.UnitCost / result?.header?.CurrencyExchRate
                        )}
                      </div>
                      <div className="start_pcls btop_pcls bg_pcls pdr_pcls fw-bold">
                        &nbsp;
                        {formatAmount(
                          e?.UnitCost / result?.header?.CurrencyExchRate
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* main total */}
              <div
                className="d-flex thead_pcls bbottom_pcls tb_fs_pcls"
                style={{
                  borderBottom: "1px solid black",
                  borderLeft: "1px solid black",
                  borderRight: "1px solid black",
                }}
              >
                <div className="col1_pcls bright_pcls"></div>
                <div className="col2_pcls centerall_pcls  bright_pcls">
                  Total
                </div>
                <div className="col3_pcls bright_pcls">
                  <div className="d-flex w-100">
                    <div className="dcol1_pcls centerall_pcls "></div>
                    <div className="dcol2_pcls centerall_pcls "></div>
                    <div className="dcol3_pcls end_pcls pdr_pcls ">
                      {result?.mainTotal?.diamonds?.Pcs}
                    </div>
                    <div className="dcol4_pcls end_pcls pdr_pcls ">
                      {result?.mainTotal?.diamonds?.Wt?.toFixed(3)}
                    </div>
                    <div
                      className="dcol6_pcls end_pcls pdr_pcls"
                      style={{ width: "37%" }}
                    >
                      {formatAmount(
                        result?.mainTotal?.diamonds?.Amount /
                        result?.header?.CurrencyExchRate
                      )}
                    </div>
                  </div>
                </div>
                <div className="col4_pcls bright_pcls">
                  <div className="d-flex w-100">
                    <div className="mcol1_pcls  "></div>
                    <div className="mcol2_pcls end_pcls pdr_pcls ">
                      {result?.mainTotal?.grosswt?.toFixed(3)}
                    </div>
                    <div className="mcol3_pcls end_pcls pdr_pcls ">
                      {(
                        result?.mainTotal?.NetWt + result?.mainTotal?.LossWt
                      )?.toFixed(3)}
                    </div>
                    <div className="end_pcls pdr_pcls" style={{ width: "45%" }}>
                      {formatAmount(
                        (result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount) /
                        result?.header?.CurrencyExchRate
                      )}
                    </div>
                  </div>
                </div>
                <div className="col5_pcls bright_pcls">
                  <div className="d-flex w-100">
                    <div className="dcol1_pcls centerall_pcls "></div>
                    <div className="dcol2_pcls centerall_pcls "></div>
                    <div className="dcol3_pcls end_pcls pdr_pcls ">
                      {result?.mainTotal?.colorstone?.Pcs +
                        result?.mainTotal?.misc?.IsHSCODE_0_pcs}
                    </div>
                    <div className="dcol4_pcls end_pcls pdr_pcls ">
                      {(
                        result?.mainTotal?.colorstone?.Wt +
                        result?.mainTotal?.misc?.IsHSCODE_0_wt
                      )?.toFixed(3)}
                    </div>
                    <div
                      className=" end_pcls pdr_pcls"
                      style={{ width: "37%" }}
                    >
                      {formatAmount(
                        (result?.mainTotal?.misc?.IsHSCODE_0_amount +
                          result?.mainTotal?.colorstone?.Amount) /
                        result?.header?.CurrencyExchRate
                      )}
                    </div>
                  </div>
                </div>
                <div className="col6_pcls bright_pcls">
                  <div className="d-flex w-100">
                    <div className="w-100 end_pcls pdr_pcls">
                      {formatAmount(
                        GrandfinalAmount, 2
                      )}
                    </div>
                  </div>
                </div>
                <div className="col7_pcls end_pcls pdr_pcls">
                  {formatAmount(
                    (result?.mainTotal?.TotalAmount +
                      result?.mainTotal?.DiscountAmt) /
                    result?.header?.CurrencyExchRate
                  )}
                </div>
              </div>

              {/* taxes and grand total */}
              <div
                className="d-flex tb_fs_pcls justify-content-end align-items-center"
                style={{
                  borderBottom: "1px solid black",
                  borderLeft: "1px solid black",
                  borderRight: "1px solid black",
                }}
              >
                <div style={{ width: "14%" }}>
                  {result?.mainTotal?.DiscountAmt !== 0 && (
                    <div className="w-100 d-flex align-items-center tb_fs_pcls">
                      <div
                        style={{ width: "50%" }}
                        className="end_pcls pdr_pcls"
                      >
                        Total Discount
                      </div>
                      <div
                        style={{ width: "50%" }}
                        className="end_pcls pdr_pcls"
                      >
                        {formatAmount(
                          result?.mainTotal?.DiscountAmt /
                          result?.header?.CurrencyExchRate
                        )}
                      </div>
                    </div>
                  )}
                  <div className="w-100 d-flex align-items-center tb_fs_pcls">
                    <div style={{ width: "50%" }} className="end_pcls pdr_pcls">
                      Total Amount
                    </div>
                    <div style={{ width: "50%" }} className="end_pcls pdr_pcls">
                      {formatAmount(
                        result?.mainTotal?.TotalAmount /
                        result?.header?.CurrencyExchRate
                      )}
                    </div>
                  </div>
                  {result?.allTaxes?.map((e, i) => {
                    return (
                      <div
                        className="w-100 d-flex align-items-center tb_fs_pcls"
                        key={i}
                      >
                        <div
                          style={{ width: "50%" }}
                          className="end_pcls pdr_pcls"
                        >
                          {e?.name} @ {e?.per}
                        </div>
                        <div
                          style={{ width: "50%" }}
                          className="end_pcls pdr_pcls"
                        >
                          {formatAmount(e?.amount)}
                        </div>
                      </div>
                    );
                  })}
                  <div className="w-100 d-flex align-items-center tb_fs_pcls">
                    <div style={{ width: "50%" }} className="end_pcls pdr_pcls">
                      {result?.header?.AddLess > 0 ? "Add" : result?.header?.AddLess < 0 ? "Less" : ""}
                    </div>
                    <div style={{ width: "50%" }} className="end_pcls pdr_pcls">
                      {result?.header?.AddLess !== 0 &&
                        formatAmount(result?.header?.AddLess / result?.header?.CurrencyExchRate
                        )}
                    </div>
                  </div>
                  {result?.header?.FreightCharges !== 0 && (
                    <div className="w-100 d-flex align-items-center tb_fs_pcls">
                      <div
                        style={{ width: "50%" }}
                        className="end_pcls pdr_pcls"
                      >
                        {result?.header?.ModeOfDel}
                      </div>
                      <div
                        style={{ width: "50%" }}
                        className="end_pcls pdr_pcls"
                      >
                        {result?.header?.FreightCharges !== 0 &&
                          formatAmount(result?.header?.FreightCharges / result?.header?.CurrencyExchRate
                          )}
                      </div>
                    </div>
                  )}
                  <div className="w-100 d-flex align-items-center tb_fs_pcls fw-bold">
                    <div style={{ width: "50%" }} className="end_pcls pdr_pcls">
                      Final Amount
                    </div>
                    <div style={{ width: "50%" }} className="end_pcls pdr_pcls">
                      {formatAmount(
                        (result?.mainTotal?.TotalAmount +
                          result?.header?.AddLess +
                          result?.header?.FreightCharges) /
                        result?.header?.CurrencyExchRate +
                        result?.allTaxesTotal
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* footer & summary */}
            <div className="SpBrders">
              <div className="d-flex justify-content-between tb_fs_pcls mt-1">
                {/* Summary */}
                <div className="d-flex flex-column sumdp10">
                  <div className="fw-bold bg_dp10 w-100 centerdp10  ball_dp10">
                    SUMMARY
                  </div>
                  <div className="d-flex w-100 fsgdp10">
                    <div className="w-50 bright_dp10  bl_dp10">
                      {
                        MetalData?.map((e, i) => {
                          return <div className="d-flex justify-content-between px-1" key={i}>
                            <p className="w-50 fw-bold tb_fs_pcls">FINE {e?.ShapeName}</p>
                            <p className="w-50 end_dp10 pe-1 tb_fs_pcls"> {fixedValues(e?.TotalPureWt, 3)} gm </p>
                          </div>
                        })
                      }
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold tb_fs_pcls">GROSS WT</div>
                        <div className="w-50 end_dp10 pe-1 tb_fs_pcls">
                          {result?.mainTotal?.grosswt?.toFixed(3)} gm
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold tb_fs_pcls">NET WT</div>
                        <div className="w-50 end_dp10 pe-1 tb_fs_pcls">
                          {(
                            result?.mainTotal?.NetWt + result?.mainTotal?.LossWt
                          )?.toFixed(3)}{" "}
                          gm
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold tb_fs_pcls">LOSSS WT</div>
                        <div className="w-50 end_dp10 pe-1 tb_fs_pcls">
                          {result?.mainTotal?.LossWt?.toFixed(3)} gm
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">DIAMOND WT</div>
                        <div className="w-50 end_dp10 pe-1">
                          {NumberWithCommas(result?.mainTotal?.diamonds?.Pcs - result?.mainTotal?.solitaire?.Pcs, 0)} / {NumberWithCommas(result?.mainTotal?.diamonds?.Wt - result?.mainTotal?.solitaire?.Wt, 3)} cts

                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">STONE WT</div>
                        <div className="w-50 end_dp10 pe-1">
                          {result?.mainTotal?.colorstone?.Pcs - result?.mainTotal?.gemstone?.Pcs} /{" "}
                          {(result?.mainTotal?.colorstone?.Wt - result?.mainTotal?.gemstone?.Wt)?.toFixed(3)} cts
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">SOLITAIRE WT</div>
                        <div className="w-50 end_dp10 pe-1">
                          {result?.mainTotal?.solitaire?.Pcs} /{" "}
                          {result?.mainTotal?.solitaire?.Wt?.toFixed(3)} cts
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">GEMSTONE WT</div>
                        <div className="w-50 end_dp10 pe-1">
                          {result?.mainTotal?.gemstone?.Pcs} /{" "}
                          {result?.mainTotal?.gemstone?.Wt?.toFixed(3)} cts
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">MISC WT</div>
                        <div className="w-50 end_dp10 pe-1">
                          {result?.mainTotal?.misc?.Pcs} /{" "}
                          {result?.mainTotal?.misc?.Wt?.toFixed(3)} gm
                        </div>
                      </div>
                    </div>
                    <div className="w-50 bright_dp10 tb_fs_pcls">
                      {MetalData?.map((e, i) => {
                        return (
                          <div key={i} className="d-flex justify-content-between px-1">
                            <p className="w-50 fw-bold">{e?.ShapeName}</p>
                            <p className="w-50 end_dp10">
                              {" "}
                              {NumberWithCommas(e?.TotalAmount / result?.header?.CurrencyExchRate, 2)}
                            </p>
                          </div>
                        )
                      })}
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">DIAMOND</div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            (result?.mainTotal?.diamonds?.Amount - result?.mainTotal?.solitaire?.Amount) /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">SOLITAIRE</div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            result?.mainTotal?.solitaire?.Amount /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">GEMSTONE</div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            result?.mainTotal?.gemstone?.Amount /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">CST</div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            (result?.mainTotal?.colorstone?.Amount - result?.mainTotal?.gemstone?.Amount) /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">MISC</div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            result?.mainTotal?.misc?.IsHSCODE_0_amount /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">MAKING </div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            (totalMakingAmount +
                              result?.mainTotal?.diamonds?.SettingAmount +
                              result?.mainTotal?.colorstone?.SettingAmount) /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">OTHER </div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            result?.mainTotal?.OtherCharges || 0 +
                            result?.mainTotal?.TotalDiamondHandling || 0 +
                            result?.mainTotal?.misc?.IsHSCODE_1_amount || 0 +
                            result?.mainTotal?.misc?.IsHSCODE_3_amount || 0, 2
                          )}
                        </div>
                      </div>
                      <div className="d-flex justify-content-between px-1">
                        <div className="w-50 fw-bold">
                          {result?.header?.AddLess >= 0 ? "ADD" : "LESS"}
                        </div>
                        <div className="w-50 end_dp10">
                          {formatAmount(
                            result?.header?.AddLess /
                            result?.header?.CurrencyExchRate
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="bg_dp10 h_bd10 ball_dp10 d-flex fsgdp10 tb_fs_pcls ">
                    <div className="w-50 h-100"></div>
                    <div className="w-50 h-100 d-flex align-items-center bl_dp10">
                      <div className="fw-bold w-50 px-1">TOTAL</div>
                      <div className="w-50 end_dp10 px-1">
                        {formatAmount(
                          (result?.mainTotal?.TotalAmount +
                            result?.header?.AddLess +
                            result?.header?.FreightCharges) /
                          result?.header?.CurrencyExchRate +
                          result?.allTaxesTotal
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Diamond Detail */}
                <div className="dia_sum_dp10 d-flex flex-column fsgdp10">
                  <div className="centerdp10 bg_dp10 fw-bold ball_dp10 tb_fs_pcls">
                    Diamond Detail 
                  </div>
                  <div
                    className="d-flex flex-column HeitFrDMDetls bright_dp10 bl_dp10"
                  >
                    {diamondArr?.map((e, i) => { 
                      return (
                        <div
                          className="d-flex justify-content-between px-1 fsgdp10 tb_fs_pcls"
                          key={i}
                        >
                          {(e?.Pcs !== 0 && e?.Wt !== 0) && (
                            <div className="fw-bold w-50 tb_fs_pcls">
                              {e?.ShapeName} {e?.QualityName} {e?.Colorname}
                            </div>
                          )}
                          {(e?.Pcs !== 0 && e?.Wt !== 0) && (
                            <div className="w-50 end_dp10 tb_fs_pcls">
                              {e?.Pcs} / {e?.Wt?.toFixed(3)} cts
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div
                    className="d-flex justify-content-between px-1 bg_dp10 h_bd10 bt_dp10 bb_dp10"
                    style={{
                      borderRight: "1px solid #BDBDBD",
                      borderLeft: "1px solid #BDBDBD",
                    }}
                  >
                    <div className="fw-bold w-50 h14_dp10"></div>
                    <div className="w-50"></div>
                  </div>
                </div>

                {/* Other Details */}
                <div className="oth_sum_dp10 fsgdp10">
                  <div className="h_bd10 centerdp10 bg_dp10 fw-bold ball_dp10 tb_fs_pcls">
                    OTHER DETAILS
                  </div>
                  <div className="d-flex flex-column justify-content-between w-100 px-1 ball_dp10 border-top-0 p-1">
                    <div className="d-flex">
                      <div className="w-50 fw-bold start_dp10 fsgdp10 tb_fs_pcls">
                        RATE IN 24KT
                      </div>
                      <div className="w-50 end_dp10 fsgdp10 tb_fs_pcls">
                        {NumberWithCommas(result?.header?.MetalRate24K, 2)}
                      </div>
                    </div>
                    <div>
                      {result?.header?.BrokerageDetails?.map((e, i) => {
                        return (
                          <div className="d-flex fsgdp10" key={i}>
                            <div className="w-50 fw-bold start_dp10">
                              {e?.label}
                            </div>
                            <div className="w-50 end_dp10">{e?.value}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Remark */}
                {result?.header?.PrintRemark === "" ? (
                  <div style={{ width: "15%" }}></div>
                ) : (
                  <div className="remark_sum_dp10 fsgdp10">
                    <div className="h_bd10 centerdp10 bg_dp10 fw-bold ball_dp10">
                      Remark
                    </div>
                    <div
                      className="p-1 bright_pcls bbottom_pcls bleft_pcls text-break"
                      dangerouslySetInnerHTML={{
                        __html: result?.header?.PrintRemark,
                      }}
                    ></div>
                  </div>
                )}

                {/* Signature */}
                <div className="check_dp10 HeitFrSigntr ball_dp10 d-flex justify-content-center align-items-end pb-1 fsgdp10 tb_fs_pcls">
                  <i>Created By</i>
                </div>
                <div className="check_dp10 HeitFrSigntr ball_dp10 d-flex justify-content-center align-items-end pb-1 fsgdp10 tb_fs_pcls">
                  <i>Checked By</i>
                </div>
              </div>

              {/* Terms Included */}
              {result?.header?.SalesRepPolicyTermsDescription !== "" ? (
                <div className="WdthTrmInclded spbrWord">
                  <p className="spbrWord"><span className="fw-bold spbrWord">TERMS INCLUDED:</span>&nbsp;
                    {
                      <span className="spbrWord"
                        dangerouslySetInnerHTML={{
                          __html: result?.header?.SalesRepPolicyTermsDescription,
                        }}
                      />
                    }
                  </p>
                </div>
              ) : ("")}
            </div>

            {/* ===== Hidden Excel export table (not visible, not printed) ===== */}
            <div className="d-none">
              <ReactHTMLTableToExcel
                id="packinglist3-xls-button"
                className="d-none"
                table="packinglist3-table-to-xls"
                filename={`PackingList3_${result?.header?.InvoiceNo}_${Date.now()}`}
                sheet="tablexls"
                buttonText="Download as XLS"
              />
              {renderExcelTable()}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
          {" "}
          {msg}{" "}
        </p>
      )}
    </>
  );
};

export default PackingList3;