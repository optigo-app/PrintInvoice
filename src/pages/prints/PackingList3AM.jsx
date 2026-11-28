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
  mergeMetals,
  mergeFindings, mergeFindingsIntoPrimaryMetal
} from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import "../../assets/css/prints/packinglist3AM.scss";
import Button from "../../GlobalFunctions/Button";
import { OrganizeInvoicePrintData } from "../../GlobalFunctions/OrganizeInvoicePrintData";
import { cloneDeep, head } from "lodash";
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
  console.log('result: ', result);
  const [msg, setMsg] = useState("");
  const [loader, setLoader] = useState(true);
  const [imgFlag, setImgFlag] = useState(true);
  const [rateAmount, setRateAmount] = useState(true);
  const [isImageWorking, setIsImageWorking] = useState(true);
  const [MetShpWise, setMetShpWise] = useState([]);
  const [notGoldMetalTotal, setNotGoldMetalTotal] = useState(0);
  const [notGoldMetalWtTotal, setNotGoldMetalWtTotal] = useState(0);
  const [secondarySize, setSecondarySize] = useState(false);
  const [header, setHeader] = useState(true);
  const [size, setSize] = useState(true);
  const [checkBoxNew, setCheckBoxNew] = useState("Single Stone");
  const [diamondDetails, setDiamondDetails] = useState([]);
  const [diamondWise, setDiamondWise] = useState([]);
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

  const loadData = (data) => {
    let address = data?.BillPrint_Json[0]?.Printlable?.split("\r\n");
    data.BillPrint_Json[0].address = address;
    setJson2Data(data?.BillPrint_Json2);
    const datas = OrganizeInvoicePrintData(
      data?.BillPrint_Json[0],
      data?.BillPrint_Json1,
      data?.BillPrint_Json2
    );

    datas.header.PrintRemark = datas.header.PrintRemark?.replace(
      /<br\s*\/?>/gi,
      ""
    );

    //grouping of jobs and isGroupJob is 1

    let finalArr = [];
    datas?.resultArray?.forEach((a) => {
      if (a?.GroupJob === "") {
        finalArr.push(a);
      } else {
        let b = cloneDeep(a);
        let find_record = finalArr.findIndex(
          (el) => el?.GroupJob === b?.GroupJob
        );
        if (find_record === -1) {
          finalArr.push(b);
        } else {
          if (
            finalArr[find_record]?.GroupJob !== finalArr[find_record]?.SrJobno
          ) {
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
          finalArr[find_record].totals.metal.IsPrimaryMetal +=
            b?.totals?.metal?.IsPrimaryMetal;
          finalArr[find_record].totals.metal.Wt += b?.totals?.metal?.Wt;
          finalArr[find_record].totals.diamonds.Wt += b?.totals?.diamonds?.Wt;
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
          finalArr[find_record].finding = [
            ...finalArr[find_record]?.finding,
            ...b?.finding,
          ]?.flat();

          finalArr[find_record].totals.finding.Wt += b?.totals?.finding?.Wt;
          finalArr[find_record].totals.finding.Pcs += b?.totals?.finding?.Pcs;
          finalArr[find_record].totals.finding.Amount +=
            b?.totals?.finding?.Amount;

          finalArr[find_record].totals.diamonds.Pcs += b?.totals?.diamonds?.Pcs;
          finalArr[find_record].totals.diamonds.Amount +=
            b?.totals?.diamonds?.Amount;

          finalArr[find_record].totals.colorstone.Wt +=
            b?.totals?.colorstone?.Wt;
          finalArr[find_record].totals.colorstone.Pcs +=
            b?.totals?.colorstone?.Pcs;
          finalArr[find_record].totals.colorstone.Amount +=
            b?.totals?.colorstone?.Amount;

          finalArr[find_record].totals.misc.Wt += b?.totals?.misc?.Wt;
          finalArr[find_record].totals.misc.allservwt +=
            b?.totals?.misc?.allservwt;
          finalArr[find_record].totals.misc.Pcs += b?.totals?.misc?.Pcs;
          finalArr[find_record].totals.misc.Amount += b?.totals?.misc?.Amount;

          finalArr[find_record].totals.metal.Amount += b?.totals?.metal?.Amount;
          finalArr[find_record].totals.metal.IsPrimaryMetal +=
            b?.totals?.metal?.IsPrimaryMetal;
          finalArr[find_record].totals.metal.IsPrimaryMetal_Amount +=
            b?.totals?.metal?.IsPrimaryMetal_Amount;

          finalArr[find_record].totals.misc.withouthscode1_2_pcs +=
            b?.totals?.misc?.withouthscode1_2_pcs;
          finalArr[find_record].totals.misc.withouthscode1_2_wt +=
            b?.totals?.misc?.withouthscode1_2_wt;
          finalArr[find_record].totals.misc.onlyHSCODE3_amt +=
            b?.totals?.misc?.onlyHSCODE3_amt;
          finalArr[find_record].totals.misc.onlyIsHSCODE0_Wt +=
            b?.totals?.misc?.onlyIsHSCODE0_Wt;
          finalArr[find_record].totals.misc.onlyIsHSCODE0_Pcs +=
            b?.totals?.misc?.onlyIsHSCODE0_Pcs;
          finalArr[find_record].totals.misc.onlyIsHSCODE0_Amount +=
            b?.totals?.misc?.onlyIsHSCODE0_Amount;
        }
      }
    });

    datas.resultArray = finalArr;

    //after groupjob
    datas?.resultArray?.forEach((e) => {
      //diamond
      let dia2 = [];
      let dia1_ = [];
      let dia2_ = [];
      e?.diamonds?.forEach((el) => {
        if (el?.GroupName === "") {
          dia1_.push(el);
        } else {
          dia2_.push(el);
        }
      });
      let dia1_g = [];
      dia1_?.forEach((ell) => {
        let bll = cloneDeep(ell);
        let findrec = dia1_g.findIndex(
          (a) =>
            a?.ShapeName === bll?.ShapeName &&
            a?.QualityName === bll?.QualityName &&
            a?.Colorname === bll?.Colorname &&
            a?.SizeName === bll?.SizeName &&
            a?.MaterialTypeName === bll?.MaterialTypeName
        );
        if (findrec === -1) {
          dia1_g.push(bll);
        } else {
          dia1_g[findrec].Wt += bll?.Wt;
          dia1_g[findrec].Pcs += bll?.Pcs;
          dia1_g[findrec].Amount += bll?.Amount;
        }
      });
      let dia2_g = [];
      dia2_?.forEach((ell) => {
        let bll = cloneDeep(ell);
        let findrec = dia2_g.findIndex(
          (a) =>
            a?.ShapeName === bll?.ShapeName &&
            a?.QualityName === bll?.QualityName &&
            a?.Colorname === bll?.Colorname &&
            a?.GroupName === bll?.GroupName
        );
        if (findrec === -1) {
          dia2_g.push(bll);
        } else {
          dia2_g[findrec].Wt += bll?.Wt;
          dia2_g[findrec].Pcs += bll?.Pcs;
          dia2_g[findrec].Amount += bll?.Amount;
        }
      });
      let dia2_g_ = [];
      dia2_g?.forEach((e) => {
        e.SizeName = e?.GroupName;
        dia2_g_.push(e);
      });
      dia2 = [...dia1_g, ...dia2_g_];

      e.diamonds = dia2;

      let misc0 = [];
      e?.misc?.forEach((el) => {
        if (el?.IsHSCOE === 0) {
          misc0?.push(el);
        }
      });

      e.misc = misc0;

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

    let diaObj = {
      ShapeName: "OTHERS",
      wtWt: 0,
      wtWts: 0,
      pcPcs: 0,
      pcPcss: 0,
      rRate: 0,
      rRates: 0,
      amtAmount: 0,
      amtAmounts: 0,
    };

    let diaonlyrndarr1 = [];
    let diaonlyrndarr2 = [];
    let diaonlyrndarr3 = [];
    let diaonlyrndarr4 = [];
    let diarndotherarr5 = [];
    let diaonlyrndarr6 = [];
    datas?.json2?.forEach((e) => {
      if (e?.MasterManagement_DiamondStoneTypeid === 1) {
        if (e.ShapeName?.toLowerCase() === "rnd") {
          diaonlyrndarr1.push(e);
        } else {
          diaonlyrndarr2.push(e);
        }
      }
    });

    diaonlyrndarr1?.forEach((e) => {
      let findRecord = diaonlyrndarr3.findIndex(
        (a) =>
          e?.StockBarcode === a?.StockBarcode &&
          e?.ShapeName === a?.ShapeName &&
          e?.QualityName === a?.QualityName &&
          e?.Colorname === a?.Colorname
      );

      if (findRecord === -1) {
        let obj = { ...e };
        obj.wtWt = e?.Wt;
        obj.pcPcs = e?.Pcs;
        obj.rRate = e?.Rate;
        obj.amtAmount = e?.Amount;
        diaonlyrndarr3.push(obj);
      } else {
        diaonlyrndarr3[findRecord].wtWt += e?.Wt;
        diaonlyrndarr3[findRecord].pcPcs += e?.Pcs;
        diaonlyrndarr3[findRecord].rRate += e?.Rate;
        diaonlyrndarr3[findRecord].amtAmount += e?.Amount;
      }
    });

    diaonlyrndarr2?.forEach((e) => {
      let findRecord = diaonlyrndarr4.findIndex(
        (a) =>
          e?.StockBarcode === a?.StockBarcode &&
          e?.ShapeName === a?.ShapeName &&
          e?.QualityName === a?.QualityName &&
          e?.Colorname === a?.Colorname
      );

      if (findRecord === -1) {
        let obj = { ...e };
        obj.wtWt = e?.Wt;
        obj.wtWts = e?.Wt;
        obj.pcPcs = e?.Pcs;
        obj.pcPcss = e?.Pcs;
        obj.rRate = e?.Rate;
        obj.rRates = e?.Rate;
        obj.amtAmount = e?.Amount;
        obj.amtAmounts = e?.Amount;
        diaonlyrndarr4.push(obj);
      } else {
        diaonlyrndarr4[findRecord].wtWt += e?.Wt;
        diaonlyrndarr4[findRecord].wtWts += e?.Wt;
        diaonlyrndarr4[findRecord].pcPcs += e?.Pcs;
        diaonlyrndarr4[findRecord].pcPcss += e?.Pcs;
        diaonlyrndarr4[findRecord].rRate += e?.Rate;
        diaonlyrndarr4[findRecord].rRates += e?.Rate;
        diaonlyrndarr4[findRecord].amtAmount += e?.Amount;
        diaonlyrndarr4[findRecord].amtAmounts += e?.Amount;
      }
    });

    diaonlyrndarr4?.forEach((e) => {
      diaObj.wtWt += e?.wtWt;
      diaObj.wtWts += e?.wtWts;
      diaObj.pcPcs += e?.pcPcs;
      diaObj.pcPcss += e?.pcPcss;
      diaObj.rRate += e?.rRate;
      diaObj.rRates += e?.rRates;
      diaObj.amtAmount += e?.amtAmount;
      diaObj.amtAmounts += e?.amtAmounts;
    });

    diaonlyrndarr3?.forEach((e) => {
      let find_record = diaonlyrndarr6?.findIndex(
        (a) =>
          e?.ShapeName === a?.ShapeName &&
          e?.QualityName === a?.QualityName &&
          e?.Colorname === a?.Colorname
      );
      if (find_record === -1) {
        let obj = { ...e };
        obj.wtWts = e?.wtWt;
        obj.pcPcss = e?.pcPcs;
        obj.rRates = e?.rRate;
        obj.amtAmounts = e?.amtAmount;
        diaonlyrndarr6.push(obj);
      } else {
        diaonlyrndarr6[find_record].wtWts += e?.wtWt;
        diaonlyrndarr6[find_record].pcPcss += e?.pcPcs;
        diaonlyrndarr6[find_record].rRates += e?.rRate;
        diaonlyrndarr6[find_record].amtAmounts += e?.amtAmount;
      }
    });

    let diamondDetail = [];
    data?.BillPrint_Json2?.forEach((e) => {
      if (e?.MasterManagement_DiamondStoneTypeid === 1) {
        let findDiamond = diamondDetail?.findIndex(
          (ele, ind) =>
            ele?.ShapeName === e?.ShapeName &&
            ele?.QualityName === e?.QualityName &&
            ele?.Colorname === e?.Colorname
        );
        if (findDiamond === -1) {
          diamondDetail.push(e);
        } else {
          diamondDetail[findDiamond].Pcs += e?.Pcs;
          diamondDetail[findDiamond].Wt += e?.Wt;
          diamondDetail[findDiamond].Amount += e?.Amount;
        }
      }
    });
    let findRND = [];
    let remaingDia = [];
    diamondDetail?.forEach((ele) => {
      if (ele?.ShapeName === "RND") {
        findRND.push(ele);
      } else {
        remaingDia.push(ele);
      }
    });

    let resultArr = [];
    findRND.sort((a, b) => {
      if (a.ShapeName !== b.ShapeName) {
        return a.ShapeName.localeCompare(b.ShapeName);
      } else if (a.QualityName !== b.QualityName) {
        return a.QualityName.localeCompare(b.QualityName);
      } else {
        return a.Colorname.localeCompare(b.Colorname);
      }
    });

    remaingDia.sort((a, b) => {
      if (a.ShapeName !== b.ShapeName) {
        return a.ShapeName.localeCompare(b.ShapeName);
      } else if (a.QualityName !== b.QualityName) {
        return a.QualityName.localeCompare(b.QualityName);
      } else {
        return a.Colorname.localeCompare(b.Colorname);
      }
    });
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
      resultArr = [...arr, obj].flat();
    } else {
      let arr = [...findRND].flat();
      let smallArr = [...remaingDia.slice(0, 6 - findRND?.length)].flat();
      let largeArr = [...remaingDia.slice(6 - findRND?.length)].flat();
      let finalArr = [...arr, ...smallArr].flat();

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
      resultArr = [...finalArr, obj].flat();
    }

    setDiamondDetails(resultArr);

    diarndotherarr5 = [...diaonlyrndarr6, diaObj];
    const sortedData = diarndotherarr5?.sort(customSort);
    setDiamondWise(sortedData);
    setResult(datas);
  };

  const customSort = (a, b) => {
    if (a?.ShapeName === "OTHER" && b?.ShapeName !== "OTHER") {
      return 1; // "OTHER" comes after any other ShapeName
    } else if (a?.ShapeName !== "OTHER" && b?.ShapeName === "OTHER") {
      return -1; // Any other ShapeName comes before "OTHER"
    } else {
      // If ShapeNames are equal, compare by QualityName
      if (a?.QualityName < b?.QualityName) {
        return -1;
      } else if (a?.QualityName > b?.QualityName) {
        return 1;
      } else {
        // If QualityNames are equal, compare by Colorname
        return a?.Colorname?.localeCompare(b?.Colorname);
      }
    }
  };
  const handleSize = (e) => {
    if (secondarySize) setSecondarySize(false);
    else {
      setSecondarySize(true);
    }
  };

  const handleHeader = (e) => {
    if (header) setHeader(false);
    else {
      setHeader(true);
    }
  };

  const handleAllSize = (e) => {
    if (size) setSize(false);
    else {
      setSize(true);
    }
  };
  const handleRateAmount = (e) => {
    if (rateAmount) setRateAmount(false);
    else {
      setRateAmount(true);
    }
  };

  const handleImageErrors = () => {
    setIsImageWorking(false);
  };

  const handleChangeNew = (label) => {
    setCheckBoxNew(label);
  };

  // ---- Excel export trigger ----
  const handleExcelExport = () => {
    const btn = document.getElementById("packinglist3am-xls-button");
    if (btn) btn.click();
  };

  const options = ["Amantran", "Crystal Cut", "Single Stone"];

  const logoMap = {
    "Amantran": result?.header?.AMJ_LOGO,
    "Crystal Cut": result?.header?.CC_LOGO,
    "Single Stone": result?.header?.SS_LOGO,
  };

  const finalAmount =
    (result?.mainTotal?.TotalAmount + result?.header?.FreightCharges) /
    result?.header?.CurrencyExchRate +
    result?.allTaxesTotal;
  const decimalPart = parseFloat(
    (finalAmount - Math.floor(finalAmount)).toFixed(2)
  );
  let roundedAmount = finalAmount;
  if (decimalPart < 0.5) {
    roundedAmount = finalAmount - decimalPart;
  } else {
    roundedAmount = finalAmount + (1 - decimalPart);
  }

  function PrintableText({ result }) {
    const htmlContent = result?.header?.Printlable?.replace(/\n/g, '<br />');

    return (
      <div
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    );
  }


  const Multimetal_summary = Object.values(
    (result?.json2 || [])
      .filter(item => item.MasterManagement_DiamondStoneTypeid === 4 && item.IsPrimaryMetal === 0)
      .reduce((acc, item) => {
        if (!acc[item.ShapeName]) {
          acc[item.ShapeName] = {
            ShapeName: item.ShapeName,
            TotalWt: 0,
            TotalAmount: 0
          };
        }
        acc[item.ShapeName].TotalWt += item.Wt;
        acc[item.ShapeName].TotalAmount += item.Amount;
        return acc;
      }, {})
  );

  console.log(Multimetal_summary);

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
    const ra = (v) => (rateAmount ? v : "");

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

    // ---------- summary lists ----------
    const weights = [];
    MetalData?.forEach((e) => weights.push({ l: `FINE ${e?.ShapeName}`, v: `${fixedValues(e?.TotalPureWt, 3)} gm` }));
    weights.push({ l: "GROSS WT", v: `${result?.mainTotal?.grosswt?.toFixed(3)} gm` });
    weights.push({
      l: "NET WT",
      v: `${fixedValues(result?.mainTotal?.metal?.Weight + result?.mainTotal?.finding?.Wt - result?.mainTotal?.LossWt, 3)} gm`,
    });
    weights.push({ l: "LOSSS WT", v: `${result?.mainTotal?.LossWt?.toFixed(3)} gm` });
    weights.push({ l: "DIAMOND WT", v: `${result?.mainTotal?.diamonds?.Pcs} / ${result?.mainTotal?.diamonds?.Wt?.toFixed(3)} cts` });
    weights.push({ l: "STONE WT", v: `${result?.mainTotal?.colorstone?.Pcs} / ${result?.mainTotal?.colorstone?.Wt?.toFixed(3)} cts` });
    weights.push({ l: "MISC WT", v: `${result?.mainTotal?.misc?.Pcs} / ${result?.mainTotal?.misc?.Wt?.toFixed(3)} gm` });

    const amounts = [];
    MetalData?.forEach((e) => amounts.push({ l: e?.ShapeName, v: fixedValues(e?.TotalAmount / R, 2) }));
    amounts.push({ l: ra("DIAMOND"), v: ra(formatAmount(result?.mainTotal?.diamonds?.Amount / R)) });
    amounts.push({ l: ra("CST"), v: ra(formatAmount(result?.mainTotal?.colorstone?.Amount / R)) });
    amounts.push({ l: ra("MISC"), v: ra(formatAmount(result?.mainTotal?.misc?.IsHSCODE_0_amount / R)) });
    amounts.push({
      l: ra("MAKING"),
      v: ra(
        formatAmount(
          (result?.mainTotal?.MakingAmount +
            result?.mainTotal?.metal?.IsNotPrimaryMetalSettingAmount +
            result?.mainTotal?.diamonds?.SettingAmount +
            result?.mainTotal?.colorstone?.SettingAmount) / R
        )
      ),
    });
    amounts.push({ l: ra("OTHER"), v: ra(formatAmount(result?.mainTotal?.OtherCharges / R)) });
    amounts.push({
      l: ra(decimalPart < 0.5 ? "LESS" : "ADD"),
      v: ra(formatAmount(decimalPart > 0.5 ? 1 - decimalPart : decimalPart)),
    });

    const diaList = (diamondDetails || []).map((e) => ({
      l: `${e?.ShapeName} ${e?.QualityName} ${e?.Colorname}`,
      v: `${e?.Pcs} / ${e?.Wt?.toFixed(3)} cts`,
    }));

    const otherList = [{ l: ra("RATE IN 24KT"), v: ra(result?.header?.MetalRate24K?.toFixed(2)) }];
    result?.header?.BrokerageDetails?.forEach((e) => otherList.push({ l: e?.label, v: e?.value }));

    const bankList = [
      `Bank name: ${result?.header?.bankname || ""}`,
      `Branch: ${result?.header?.bankaddress || ""}`,
      `Account Name: ${result?.header?.accountname || ""}`,
      `Account No: ${result?.header?.accountnumber || ""}`,
      `RTGS NEFT IFSC: ${result?.header?.rtgs_neft_ifsc || ""}`,
    ];

    const sumRows = Math.max(weights.length, amounts.length, diaList.length, otherList.length, bankList.length);

    // ---------- bill / ship / right blocks ----------
    const clean = (arr) => arr.filter((x) => x !== undefined && x !== null && String(x).trim() !== "");
    const billLines = clean([
      result?.header?.lblBillTo,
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
      ...(result?.header?.Printlable !== "" ? String(result?.header?.Printlable || "").split(/\r?\n/) : []),
    ]);
    const rightLines = [
      { l: "BILL NO : ", v: result?.header?.InvoiceNo },
      { l: "DATE : ", v: result?.header?.EntryDate },
      { l: `${result?.header?.HSN_No_Label || ""} : `, v: result?.header?.HSN_No },
      { l: "Sale Person Name : ", v: result?.header?.SalesRepName },
    ];
    const custRows = Math.max(billLines.length, shipLines.length, rightLines.length);

    const signLeft = Math.floor(N / 2);
    const signRight = N - signLeft;

    return (
      <table id="packinglist3am-table-to-xls" style={{ borderCollapse: "collapse" }}>
        <tbody>
          {/* ---------- Head label (always) ---------- */}
          <tr>
            <td colSpan={N} style={{ ...bold, fontSize: "16px", ...bgHead }}>
              {result?.header?.PrintHeadLabel ?? "PACKING LIST"}
            </td>
          </tr>

          {/* ---------- Company header (Header flag) ---------- */}
          {header && (
            <>
              <tr>
                <td colSpan={N - 6} style={bold}>{result?.header?.CompanyFullName}</td>
                <td colSpan={6} rowSpan={7} style={{ textAlign: "right", verticalAlign: "top" }} width={190} height={120}>
                  {logoMap[checkBoxNew] && (
                    <img src={logoMap[checkBoxNew]} alt={checkBoxNew + " Logo"} width={190} height={80} />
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
              <tr><td colSpan={N - 6}>{result?.header?.CompanyEmail} | +{result?.header?.CompanyWebsite}</td></tr>
              <tr>
                <td colSpan={N - 6}>
                  {result?.header?.Company_VAT_GST_No} | {result?.header?.Company_CST_STATE} - {result?.header?.Company_CST_STATE_No} | PAN - {result?.header?.Com_pannumber}
                </td>
              </tr>
              <tr><td colSpan={N}>{NB}</td></tr>
            </>
          )}

          {/* ---------- Customer header ---------- */}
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
            const mergedMetals = mergeMetals(e?.metal);
            const mergedFindings = mergeFindings(e?.finding);
            const { findings: finalFindings, metals: finalMetals } =
              mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);

            // ---- Diamond lines ----
            const diaLines = (e?.diamonds || []).map((el) => ({
              code: `${el?.MaterialTypeName} ${el?.ShapeName} ${el?.QualityName} ${el?.Colorname}`,
              size: size ? (secondarySize ? el?.SecondarySize : el?.SizeName) : "",
              pcs: el?.Pcs,
              wt: el?.Wt?.toFixed(3),
              rate: rateAmount
                ? (el?.Amount / R / (el?.isRateOnPcs == 1 ? el?.Pcs : el?.Wt))?.toFixed(2)
                : "",
              amount: rateAmount ? formatAmount(el?.Amount / R, 2) : "",
            }));

            // ---- Metal lines ----
            const metalLines = [];
            finalMetals?.forEach((el, ind) => {
              if (el?.IsPrimaryMetal === 1) {
                metalLines.push({
                  q: `${el?.ShapeName} ${el?.QualityName}`,
                  gwt: ind === 0 ? formatAmount(e?.grosswt, 3) : formatAmount(el?.Weight, 3),
                  nl: formatAmount(el?.Weight - (el?.IsPrimaryMetal == 1 ? e?.LossWt : 0), 3),
                  rate: rateAmount ? formatAmount(el?.Rate) : "",
                  amount: formatAmount(el?.Amount / R),
                });
              } else {
                metalLines.push({
                  q: `${el?.ShapeName} ${el?.QualityName}`,
                  gwt: "",
                  nl: el?.Weight?.toFixed(3),
                  rate: rateAmount ? formatAmount(el?.Rate) : "",
                  amount: rateAmount ? formatAmount(el?.Amount / R, 2) : "",
                });
              }
            });
            finalFindings?.forEach((el) => {
              metalLines.push({
                q: e?.GroupJob !== "" ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName,
                gwt: "",
                nl: formatAmount(el?.Wt, 3),
                rate: formatAmount(el?.Rate, 2),
                amount: formatAmount(el?.Amount / R, 2),
              });
            });
            if (e?.LossWt !== 0) {
              metalLines.push({
                q: "Loss",
                gwt: `${e?.LossPer?.toFixed(3)} %`,
                nl: e?.LossWt?.toFixed(3),
                rate: rateAmount ? formatAmount(e?.metal?.find((f) => f.IsPrimaryMetal === 1)?.Rate || 0, 2) : "",
                amount: rateAmount ? formatAmount(e?.LossAmt / R) : "",
              });
            }

            // ---- Stone & Misc lines ----
            const stoneLines = [];
            e?.colorstone?.forEach((el) => {
              stoneLines.push({
                code: `${el?.ShapeName} ${el?.QualityName} ${el?.Colorname}`,
                size: secondarySize ? el?.SecondarySize : el?.SizeName,
                pcs: el?.Pcs,
                wt: el?.Wt?.toFixed(3),
                rate: rateAmount ? formatAmount(el?.Rate) : "",
                amount: rateAmount ? formatAmount(el?.Amount / R) : "",
              });
            });
            e?.misc_0List?.forEach((el) => {
              stoneLines.push({
                code: `${el?.ShapeName?.length !== 0 ? "M : " : ""}${el?.ShapeName} ${el?.QualityName}`,
                size: secondarySize ? el?.SecondarySize : el?.SizeName,
                pcs: el?.Pcs,
                wt: el?.Wt?.toFixed(3),
                rate: rateAmount ? formatAmount(el?.Rate) : "",
                amount: rateAmount ? formatAmount(el?.Amount / R) : "",
              });
            });

            // ---- Labour lines ----
            const labourLines = [];
            if (e?.MakingAmount !== 0) {
              labourLines.push({
                name: rateAmount ? "Labour" : "",
                rate: rateAmount
                  ? e?.MakingChargeDiscount !== 0
                    ? `${fixedValues(e?.MakingChargeDiscount, 2)} ${e?.ismakingchargelabourondiscount == 2 ? "%" : ""}`
                    : `${formatAmount(e?.MaKingCharge_Unit)} `
                  : "",
                amount: rateAmount
                  ? formatAmount(e?.MM_MakingAmount !== 0 ? e?.MakingAmount + e?.MM_MakingAmount : e?.MakingAmount)
                  : "",
              });
            }
            e?.other_details_array?.forEach((ele) =>
              labourLines.push({
                name: rateAmount ? ele?.label : "",
                rate: "",
                amount: rateAmount ? ele?.value : "",
              })
            );
            [e?.misc_1List, e?.misc_2List, e?.misc_3List].forEach((list) =>
              list?.forEach((ele) => {
                if (ele?.Amount !== 0) {
                  labourLines.push({
                    name: ele?.ShapeName,
                    rate: "",
                    amount: rateAmount ? formatAmount(ele?.Amount / R) : "",
                  });
                }
              })
            );
            if (e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount !== 0) {
              labourLines.push({
                name: rateAmount ? "Setting" : "",
                rate: "",
                amount: rateAmount
                  ? formatAmount((e?.totals?.diamonds?.SettingAmount + e?.totals?.colorstone?.SettingAmount) / R)
                  : "",
              });
            }
            if (e?.totals?.finding?.SettingAmount !== 0) {
              labourLines.push({
                name: rateAmount ? "Labour" : "",
                rate: rateAmount ? formatAmount(e?.totals?.finding?.SettingRate) : "",
                amount: rateAmount ? formatAmount(e?.totals?.finding?.SettingAmount / R) : "",
              });
            }
            if (e?.TotalDiamondHandling !== 0) {
              labourLines.push({
                name: rateAmount ? "Handling" : "",
                rate: "",
                amount: rateAmount ? formatAmount(e?.TotalDiamondHandling / R) : "",
              });
            }

            // Labour per-job total (same condition as print)
            const labourSumCheck =
              e?.OtherCharges +
              e?.TotalDiamondHandling +
              e?.totals?.misc?.IsHSCODE_1_amount +
              e?.totals?.misc?.IsHSCODE_2_amount +
              e?.totals?.misc?.IsHSCODE_3_amount +
              e?.totals?.diamonds?.SettingAmount +
              e?.totals?.colorstone?.SettingAmount +
              e?.totals?.finding?.SettingAmount +
              e?.MakingAmount;
            const labourTotalText = rateAmount
              ? labourSumCheck !== 0
                ? formatAmount((labourSumCheck + e?.totals?.metal?.IsNotPrimaryMetalSettingAmount) / R)
                : NB
              : NB;

            const unitCostText = rateAmount ? formatAmount(e?.UnitCost / R) : NB;

            return (
              <React.Fragment key={i}>
                {/* ---- detail row ---- */}
                <tr>
                  <td rowSpan={2} style={{ ...cellB, ...center }}>{i + 1}</td>

                  <td rowSpan={2} style={{ ...cellB, ...wrap }}>
                    <div>{e?.designno} &nbsp;&nbsp; {e?.GroupJob !== "" ? e?.GroupJob : e?.SrJobno}</div>
                    <div>{e?.Categoryname} &nbsp;&nbsp; {e?.MetalColor}</div>
                    {imgFlag && e?.DesignImage ? (
                      <div style={center}>
                        <img src={e?.DesignImage} alt="design" width="80" height="80" onError={(ev) => handleImageError(ev)} />
                      </div>
                    ) : null}
                    {e?.JobSKUNo !== "" && <div style={{ ...center, ...bold }}>{e?.JobSKUNo}</div>}
                    <div style={center}>Certificate# : <b>{e?.CertificateNo === "" ? "No" : e?.CertificateNo}</b></div>
                    <div style={center}>HUID : <b>{e?.HUID === "" ? "No" : e?.HUID}</b></div>
                    {e?.PO !== "" && <div style={{ ...center, ...bold }}>PO : {e?.PO}</div>}
                    {e?.lineid !== "" && <div style={center}>{e?.lineid}</div>}
                    {e?.Tunch !== "" && <div style={center}>Tunch : <b>{e?.Tunch?.toFixed(3)}</b></div>}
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
                    {rateAmount
                      ? e?.totals?.diamonds?.Amount !== 0
                        ? formatAmount(e?.totals?.diamonds?.Amount / R)
                        : NB
                      : NB}
                  </td>

                  {/* Metal totals */}
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{fixedValues(e?.grosswt, 3)}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {fixedValues(e?.totals?.metal?.Weight + e?.totals?.finding?.Wt, 3)}
                  </td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {rateAmount
                      ? formatAmount((e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) / R, 2)
                      : NB}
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
                    {rateAmount
                      ? e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount !== 0
                        ? formatAmount((e?.totals?.misc?.IsHSCODE_0_amount + e?.totals?.colorstone?.Amount) / R)
                        : NB
                      : NB}
                  </td>

                  {/* Labour total */}
                  <td style={tb}>{NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{labourTotalText}</td>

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
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {rateAmount ? formatAmount(result?.mainTotal?.diamonds?.Amount / R) : NB}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{fixedValues(result?.mainTotal?.grosswt, 3)}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {(result?.mainTotal?.NetWt + result?.mainTotal?.LossWt)?.toFixed(3)}
            </td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {formatAmount((result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount) / R, 2)}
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
              {rateAmount
                ? formatAmount((result?.mainTotal?.misc?.IsHSCODE_0_amount + result?.mainTotal?.colorstone?.Amount) / R)
                : NB}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {rateAmount
                ? formatAmount(
                  (result?.mainTotal?.OtherCharges +
                    result?.mainTotal?.TotalDiamondHandling +
                    result?.mainTotal?.diamonds?.SettingAmount +
                    result?.mainTotal?.colorstone?.SettingAmount +
                    result?.mainTotal?.finding?.SettingAmount +
                    result?.mainTotal?.MakingAmount +
                    result?.mainTotal?.misc?.IsHSCODE_1_amount +
                    result?.mainTotal?.misc?.IsHSCODE_2_amount +
                    result?.mainTotal?.misc?.IsHSCODE_3_amount +
                    result?.mainTotal?.metal?.IsNotPrimaryMetalSettingAmount) / R
                )
                : NB}
            </td>

            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {rateAmount
                ? formatAmount((result?.mainTotal?.TotalAmount + result?.mainTotal?.DiscountAmt) / R)
                : NB}
            </td>
          </tr>

          {/* ---------- Taxes & grand total ---------- */}
          {result?.mainTotal?.DiscountAmt !== 0 && (
            <tr>
              <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>Total Discount</td>
              <td colSpan={2} style={{ ...right, borderRight: B }}>
                {rateAmount ? formatAmount(result?.mainTotal?.DiscountAmt / R) : NB}
              </td>
            </tr>
          )}
          <tr>
            <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
            <td colSpan={3} style={right}>Total Amount</td>
            <td colSpan={2} style={{ ...right, borderRight: B }}>
              {rateAmount ? formatAmount(result?.mainTotal?.TotalAmount / R) : NB}
            </td>
          </tr>
          {result?.allTaxes?.map((t, i) => (
            <tr key={`tax-${i}`}>
              <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>{t?.name} @ {t?.per}</td>
              <td colSpan={2} style={{ ...right, borderRight: B }}>{rateAmount ? formatAmount(t?.amount) : NB}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
            <td colSpan={3} style={right}>{decimalPart < 0.5 ? "Less" : "Add"}</td>
            <td colSpan={2} style={{ ...right, borderRight: B }}>
              {rateAmount ? formatAmount(decimalPart > 0.5 ? 1 - decimalPart : decimalPart) : NB}
            </td>
          </tr>
          {result?.header?.FreightCharges !== 0 && (
            <tr>
              <td colSpan={N - 5} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>{result?.header?.ModeOfDel || NB}</td>
              <td colSpan={2} style={{ ...right, borderRight: B }}>
                {rateAmount ? formatAmount(result?.header?.FreightCharges / R) : NB}
              </td>
            </tr>
          )}
          <tr>
            <td colSpan={N - 5} style={{ borderLeft: B, borderBottom: B }}>{NB}</td>
            <td colSpan={3} style={{ ...right, ...bold, borderBottom: B }}>Final Amount</td>
            <td colSpan={2} style={{ ...right, ...bold, borderRight: B, borderBottom: B }}>
              {rateAmount ? formatAmount(roundedAmount) : NB}
            </td>
          </tr>

          <tr><td colSpan={N}>{NB}</td></tr>

          {/* ---------- Summary block ---------- */}
          <tr>
            <td colSpan={8} style={{ ...cellB, ...bgColor, ...center, ...bold }}>SUMMARY</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>Diamond Detail</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>OTHER DETAILS</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>Bank Details</td>
          </tr>
          {Array.from({ length: sumRows }).map((_, k) => {
            const w = weights[k];
            const a = amounts[k];
            const dd = diaList[k];
            const o = otherList[k];
            const bk = bankList[k];
            return (
              <tr key={`sum-${k}`}>
                <td colSpan={2} style={{ borderLeft: B, ...bold }}>{w ? w.l : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{w ? w.v : NB}</td>
                <td colSpan={2} style={bold}>{a ? (a.l || NB) : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{a ? (a.v || NB) : NB}</td>
                <td colSpan={3} style={bold}>{dd ? dd.l : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{dd ? dd.v : NB}</td>
                <td colSpan={3} style={bold}>{o ? (o.l || NB) : NB}</td>
                <td colSpan={2} style={{ ...right, borderRight: B }}>{o ? (o.v || NB) : NB}</td>
                <td colSpan={5} style={{ borderRight: B, ...wrap }}>{bk ? bk : NB}</td>
              </tr>
            );
          })}
          <tr>
            <td colSpan={4} style={{ ...cellB, ...bgColor }}>{NB}</td>
            <td colSpan={2} style={{ borderTop: B, borderBottom: B, ...bgColor, ...bold }}>{rateAmount ? "TOTAL" : NB}</td>
            <td colSpan={2} style={{ borderTop: B, borderBottom: B, borderRight: B, ...bgColor, ...right, ...bold }}>
              {rateAmount ? formatAmount(roundedAmount) : NB}
            </td>
            <td colSpan={5} style={{ ...cellB, ...bgColor }}>{NB}</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor }}>{NB}</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor }}>{NB}</td>
          </tr>

          {/* ---------- Remark ---------- */}
          {result?.header?.PrintRemark !== "" && (
            <>
              <tr><td colSpan={N} style={bold}>Remark</td></tr>
              <tr>
                <td
                  colSpan={N}
                  style={{ verticalAlign: "top", ...wrap }}
                  dangerouslySetInnerHTML={{ __html: result?.header?.PrintRemark }}
                />
              </tr>
            </>
          )}

          {/* ---------- Terms & Condition ---------- */}
          <tr><td colSpan={N} style={bold}>Terms &amp; Condition:</td></tr>
          <tr>
            <td
              colSpan={N}
              style={{ verticalAlign: "top", ...wrap }}
              dangerouslySetInnerHTML={{ __html: result?.header?.Declaration }}
            />
          </tr>

          {/* ---------- Signature ---------- */}
          <tr>
            <td
              colSpan={signLeft}
              style={{ ...cellB, verticalAlign: "bottom", ...center, ...bold }}
              height={90}
            >
              Customer Signature
            </td>
            <td colSpan={signRight} style={{ ...cellB, ...center }}>
              <div style={bold}>For {result?.header?.CompanyFullName}</div>
              {result?.header?.DigitalSignature ? (
                <div>
                  <img src={result?.header?.DigitalSignature} alt="" width={80} height={80} />
                </div>
              ) : null}
              <div style={bold}>Authorized Signature</div>
            </td>
          </tr>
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
              {options?.map((labelText, index) => (
                <div key={index} className="px-2">
                  <input
                    type="checkbox"
                    onChange={() => handleChangeNew(labelText)}
                    value={checkBoxNew}
                    checked={checkBoxNew === labelText}
                    id={index}
                  />
                  <label htmlFor={index} className="user-select-none mx-1">
                    {labelText}
                  </label>
                </div>
              ))}
              <div className="px-2">
                <input
                  type="checkbox"
                  onChange={handleRateAmount}
                  value={rateAmount}
                  checked={rateAmount}
                  id="rateAmount"
                />
                <label htmlFor="rateAmount" className="user-select-none mx-1">
                  With Rate & Amount
                </label>
              </div>
              <div className="px-2">
                <input
                  type="checkbox"
                  onChange={handleAllSize}
                  value={size}
                  checked={size}
                  id="imgshow"
                />
                <label htmlFor="imgshow" className="user-select-none mx-1">
                  With Size
                </label>
              </div>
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
                  onChange={handleHeader}
                  value={header}
                  checked={header}
                  id="header"
                />
                <label htmlFor="header" className="user-select-none mx-1">
                  Header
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
            {header && <div className="px-1 spbrWord com_fs_pcl3 mainHeadWD">
              <div className="justify-content-start spbrWord fs_14_pcls">
                <div className="fs_16_pcls fw-bold py-1 spbrWord">
                  {result?.header?.CompanyFullName}
                </div>
                <div>{result?.header?.CompanyAddress}</div>
                <div>{result?.header?.CompanyAddress2}</div>
                <div>
                  {result?.header?.CompanyCity}-
                  {result?.header?.CompanyPinCode},
                  {result?.header?.CompanyState}(
                  {result?.header?.CompanyCountry})
                </div>
                <div>T {result?.header?.CompanyTellNo}</div>
                <div>
                  {result?.header?.CompanyEmail} | +
                  {result?.header?.CompanyWebsite}
                </div>
                <div>
                  {result?.header?.Company_VAT_GST_No} |{" "}
                  {result?.header?.Company_CST_STATE} -{" "}
                  {result?.header?.Company_CST_STATE_No} | PAN -{" "}
                  {result?.header?.Com_pannumber}
                </div>
              </div>
              {logoMap[checkBoxNew] && (
                <div className="justify-content-end">
                  <img
                    src={logoMap[checkBoxNew]}
                    alt={checkBoxNew + " Logo"}
                    style={{ width: "190px", paddingTop: "1px" }}
                  />
                </div>
              )}
            </div>
            }
            {/* customer header */}
            <div className="d-flex  mt-1 brall_pcls brall_pcls spbrWord">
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
                <div className="d-flex align-items-center">
                  <div className="fw-bold billbox_pcls">Sale Person Name</div>
                  <div>{result?.header?.SalesRepName}</div>
                </div>
              </div>
            </div>

            {/* table */}
            <div className="mt-1 ">
              {/* table header */}
              <div
                className="d-flex thead_pcls bbottom_pcls tb_fs_pcls_head"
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
                  <div className="w-100 centerall_pcls bbottom_pcls">
                    Metal
                  </div>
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

              {/* table data */}
              {result?.resultArray?.map((e, i) => {
                const mergedMetals = mergeMetals(e?.metal);
                const mergedFindings = mergeFindings(e?.finding);

                const { findings: finalFindings, metals: finalMetals } =
                  mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);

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
                    <div className="col2_pcls start_top_pcls flex-column bright_pcls pt-1">
                      <div className="d-flex flex-wrap justify-content-between align-items-center w-100 text-break pdl_pcls pdr_pcls">
                        <div className="spbrWord">{e?.designno}</div>
                        <div>{e?.GroupJob !== "" ? e?.GroupJob : e?.SrJobno}</div>
                      </div>
                      <div className="d-flex flex-wrap justify-content-between align-items-center w-100 text-break pdl_pcls pdr_pcls">
                        <div>{e?.Categoryname}</div>
                        <div>{e?.MetalColor}</div>
                      </div>
                      <div className="d-flex flex-wrap justify-content-end w-100 text-break pdr_pcls"></div>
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
                      {e?.JobSKUNo !== "" && (
                        <div className="centerall_pcls text-break w-100">
                          <div className="fw-bold">{e?.JobSKUNo}</div>
                        </div>
                      )}
                      {e?.CertificateNo === "" ? (
                        <div className="centerall_pcls text-break w-100">
                          Certificate# : <span className="fw-bold">No</span>
                        </div>
                      ) : (
                        <div className="centerall_pcls text-break w-100">
                          Certificate# :{" "}
                          <span className="fw-bold">{e?.CertificateNo}</span>
                        </div>
                      )}
                      {e?.HUID === "" ? (
                        <div className="centerall_pcls text-break w-100">
                          HUID : <span className="fw-bold">No</span>
                        </div>
                      ) : (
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

                    <div className="col3_pcls d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {e?.diamonds?.map((el, idia) => {
                          return (
                            <div className="d-flex w-100" key={idia}>
                              <div className="dcol1_pcls start_center_pcls spbrWord pdl_pcls">
                                {el?.MaterialTypeName +
                                  " " +
                                  el?.ShapeName +
                                  " " +
                                  el?.QualityName +
                                  " " +
                                  el?.Colorname}
                              </div>
                              <div className="dcol2_pcls spTxCen spbrWord pdl_pcls">
                                {size
                                  ? secondarySize
                                    ? el?.SecondarySize
                                    : el?.SizeName
                                  : ""}
                              </div>
                              <div className="dcol3_pcls end_pcls pdr_pcls">
                                {el?.Pcs}
                              </div>
                              <div className="dcol4_pcls end_pcls pdr_pcls">
                                {el?.Wt?.toFixed(3)}
                              </div>
                              <div className="dcol5_pcls end_pcls pdr_pcls">
                                {rateAmount
                                  ? (
                                    el?.Amount /
                                    result?.header?.CurrencyExchRate /
                                    (el?.isRateOnPcs == 1 ? el?.Pcs : el?.Wt)
                                  )?.toFixed(2)
                                  : ""}
                              </div>
                              <div className="dcol6_pcls end_pcls pdr_pcls fw-bold">
                                {rateAmount
                                  ? formatAmount(
                                    el?.Amount /
                                    result?.header?.CurrencyExchRate,
                                    2
                                  )
                                  : ""}
                              </div>
                            </div>
                          );
                        })}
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
                          {rateAmount
                            ? e?.totals?.diamonds?.Amount !== 0 &&
                            formatAmount(
                              e?.totals?.diamonds?.Amount /
                              result?.header?.CurrencyExchRate
                            )
                            : ""}
                        </div>
                      </div>
                    </div>

                    <div className="col4_pcls  d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {finalMetals?.map((el, ind) => {

                          const findingWtForThisJob =
                            e?.finding
                              ?.filter(f => f.StockBarcode === el.StockBarcode)
                              ?.reduce((sum, f) => sum + (Number(f.Wt) || 0), 0) || 0;

                          return (
                            <>
                              {el?.IsPrimaryMetal === 1 ? (
                                <div className="d-flex w-100" key={ind}>
                                  <div className="mcol1_pcls start_center_pcls spbrWord pdl_pcls">
                                    {el?.ShapeName + " " + el?.QualityName}
                                  </div>
                                  <div className="mcol2_pcls end_pcls pdr_pcls">
                                    {
                                      el?.IsPrimaryMetal == 1
                                        ? (
                                          ind === 0
                                            ? formatAmount(
                                              e?.grosswt,
                                              3
                                            )
                                            : formatAmount(el?.Weight, 3)
                                        )
                                        : ""
                                    }
                                  </div>
                                  <div className="mcol3_pcls end_pcls pdr_pcls">
                                    {formatAmount(el?.Weight - (el?.IsPrimaryMetal == 1 ? e?.LossWt : 0), 3)}
                                  </div>
                                  <div className="mcol4_pcls end_pcls pdr_pcls">
                                    {rateAmount
                                      ? formatAmount(
                                        el?.Rate
                                      )
                                      : ""}
                                  </div>
                                  <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                                    {
                                      formatAmount(
                                        el?.Amount
                                        /
                                        result?.header
                                          ?.CurrencyExchRate
                                      )}
                                  </div>
                                </div>
                              ) : (
                                <div className="d-flex w-100" key={ind}>
                                  <div className="mcol1_pcls start_center_pcls pdl_pcls">
                                    {el?.ShapeName + " " + el?.QualityName}
                                  </div>
                                  <div className="mcol2_pcls end_pcls pdr_pcls"></div>
                                  <div className="mcol3_pcls end_pcls pdr_pcls">
                                    {el?.Weight?.toFixed(3)}
                                  </div>
                                  <div className="mcol4_pcls end_pcls pdr_pcls">
                                    {rateAmount ? formatAmount(el?.Rate) : ""}
                                  </div>
                                  <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                                    {rateAmount
                                      ? formatAmount((el?.Amount / result?.header?.CurrencyExchRate), 2)
                                      : ""}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })}

                        {finalFindings?.length > 0 && finalFindings?.map((el, ind) => {
                          const nonPrimaryTotalWt = finalMetals
                            ?.filter((m) => m?.IsPrimaryMetal === 0)
                            ?.reduce((sum, m) => sum + (m?.Wt || 0), 0);

                          const finalFindingWt =
                            (e?.totals?.finding?.Wt || 0) -
                            nonPrimaryTotalWt;

                          const metalRate =
                            e?.metal
                              ?.filter(f => f.StockBarcode === el.StockBarcode)
                              ?.reduce((sum, f) => sum + (Number(f.Rate) || 0), 0) || 0;

                          return (
                            <div key={ind} style={{ margin: "0px 2px" }}>
                              <div style={{ display: "flex" }}>
                                <div
                                  className="spbrWord"
                                  style={{ width: "37%" }}
                                >
                                  {e?.GroupJob !== '' ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName}
                                </div>

                                <div
                                  style={{
                                    width: "17%",
                                    display: "flex",
                                    justifyContent: "flex-end",
                                  }}
                                >
                                  {formatAmount(el?.Wt, 3)}
                                </div>

                                <div
                                  style={{
                                    width: "20%",
                                    display: "flex",
                                    justifyContent: "flex-end",
                                  }}
                                >
                                  {formatAmount(el?.Rate, 2)}
                                </div>

                                <div
                                  className="spBold"
                                  style={{
                                    width: "26%",
                                    display: "flex",
                                    justifyContent: "flex-end",
                                  }}
                                >
                                  {formatAmount((el?.Amount / result?.header?.CurrencyExchRate), 2)}
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {e?.LossWt !== 0 && (
                          <div className="d-flex w-100 pt-1">
                            <div className="mcol1_pcls start_center_pcls pdl_pcls">
                              Loss
                            </div>
                            <div className="mcol2_pcls end_pcls pdr_pcls">
                              {e?.LossPer?.toFixed(3)} %
                            </div>
                            <div className="mcol3_pcls end_pcls pdr_pcls">
                              {e?.LossWt?.toFixed(3)}
                            </div>
                            <div className="mcol4_pcls end_pcls pdr_pcls">
                              {rateAmount ? formatAmount(e?.metal?.find(f => f.IsPrimaryMetal === 1)?.Rate || 0, 2) : ""}
                            </div>
                            <div className="mcol5_pcls end_pcls pdr_pcls fw-bold">
                              {rateAmount
                                ? formatAmount(
                                  e?.LossAmt /
                                  result?.header?.CurrencyExchRate
                                )
                                : ""}
                            </div>
                          </div>
                        )}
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
                      <div className="d-flex w-100 btop_pcls bg_pcls fw-bold">
                        <div className="mcol1_pcls ">&nbsp;</div>
                        <div className="mcol2_pcls end_pcls pdr_pcls">
                          {fixedValues(e?.grosswt, 3)}
                        </div>
                        <div className="mcol3_pcls end_pcls pdr_pcls">
                          {fixedValues((e?.totals?.metal?.Weight + e?.totals?.finding?.Wt), 3)}
                        </div>
                        <div
                          className="end_pcls pdr_pcls"
                          style={{ width: "45%" }}
                        >
                          {rateAmount
                            ?
                            formatAmount(
                              (e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) /
                              result?.header?.CurrencyExchRate, 2
                            )
                            : ""}
                        </div>
                      </div>
                    </div>

                    <div className="col5_pcls  d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {e?.colorstone?.map((el, ind) => {
                          return (
                            <div className="d-flex w-100" key={ind}>
                              <div className="dcol1_pcls spbrWord start_center_pcls pdl_pcls">
                                {el?.ShapeName +
                                  " " +
                                  el?.QualityName +
                                  " " +
                                  el?.Colorname}
                              </div>
                              <div className="dcol2_pcls spTxCen pdl_pcls">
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
                                {rateAmount ? formatAmount(el?.Rate) : ""}
                              </div>
                              <div className="dcol6_pcls end_pcls pdr_pcls fw-bold">
                                {rateAmount
                                  ? formatAmount(
                                    el?.Amount /
                                    result?.header?.CurrencyExchRate
                                  )
                                  : ""}
                              </div>
                            </div>
                          );
                        })}
                        {e?.misc_0List?.map((el, ind) => {
                          return (
                            <div className="d-flex w-100" key={ind}>
                              <div className="dcol1_pcls start_center_pcls pdl_pcls">
                                {el?.ShapeName?.length !== 0 && "M : "}
                                {el?.ShapeName + " " + el?.QualityName}
                              </div>
                              <div className="dcol2_pcls spTxCen pdl_pcls">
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
                                {rateAmount ? formatAmount(el?.Rate) : ""}
                              </div>
                              <div className="dcol6_pcls end_pcls pdr_pcls fw-bold">
                                {rateAmount
                                  ? formatAmount(
                                    el?.Amount /
                                    result?.header?.CurrencyExchRate
                                  )
                                  : ""}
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
                          {rateAmount
                            ? e?.totals?.misc?.IsHSCODE_0_amount +
                            e?.totals?.colorstone?.Amount !==
                            0 &&
                            formatAmount(
                              (e?.totals?.misc?.IsHSCODE_0_amount +
                                e?.totals?.colorstone?.Amount) /
                              result?.header?.CurrencyExchRate
                            )
                            : ""}
                        </div>
                      </div>
                    </div>

                    <div className="col6_pcls  d-flex flex-column justify-content-between bright_pcls">
                      <div>
                        {e?.MakingAmount !== 0 && (
                          <div className="d-flex w-100">
                            <div className="lcol1_pcls start_center_pcls pdl_pcls">
                              {rateAmount ? "Labour" : ""}
                            </div>
                            <div className="lcol1_pcls end_pcls pdr_pcls">

                              {rateAmount
                                ? e?.MakingChargeDiscount !== 0 ? `${fixedValues(e?.MakingChargeDiscount, 2)} ${e?.ismakingchargelabourondiscount == 2 ? "%" : ""}` : `${formatAmount(e?.MaKingCharge_Unit)} `
                                : ""}
                            </div>
                            <div className="lcol1_pcls end_pcls pdr_pcls">
                              {rateAmount
                                ? formatAmount(e?.MM_MakingAmount !== 0 ?
                                  e?.MakingAmount + e?.MM_MakingAmount : e?.MakingAmount
                                )
                                : ""}
                            </div>
                          </div>
                        )}

                        {e?.other_details_array?.map((ele, inds) => {
                          return (
                            <div className="d-flex w-100" key={inds}>
                              <div className="w-75 start_center_pcls pdl_pcls text-break">
                                {rateAmount ? ele?.label : ""}
                              </div>
                              <div className="w-25 end_pcls pdr_pcls">
                                {rateAmount ? ele?.value : ""}
                              </div>
                            </div>
                          );
                        })}
                        {e?.misc_1List?.map((ele, inds) => {
                          return (
                            <>
                              {ele?.Amount !== 0 && (
                                <div className="d-flex w-100" key={inds}>
                                  <div className="w-50 start_center_pcls pdl_pcls text-break">
                                    {ele?.ShapeName}
                                  </div>
                                  <div className="w-50 end_pcls pdr_pcls">
                                    {rateAmount
                                      ? formatAmount(
                                        ele?.Amount /
                                        result?.header?.CurrencyExchRate
                                      )
                                      : ""}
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
                                  <div className="w-50 start_center_pcls pdl_pcls text-break">
                                    {ele?.ShapeName}
                                  </div>
                                  <div className="w-50 end_pcls pdr_pcls">
                                    {rateAmount
                                      ? formatAmount(
                                        ele?.Amount /
                                        result?.header?.CurrencyExchRate
                                      )
                                      : ""}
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
                                  <div className="w-50 start_center_pcls pdl_pcls text-break">
                                    {ele?.ShapeName}
                                  </div>
                                  <div className="w-50 end_pcls pdr_pcls">
                                    {rateAmount
                                      ? formatAmount(
                                        ele?.Amount /
                                        result?.header?.CurrencyExchRate
                                      )
                                      : ""}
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
                                {rateAmount ? "Setting" : ""}
                              </div>
                              <div className="w-50 end_pcls pdr_pcls">
                                {rateAmount
                                  ? formatAmount(
                                    (e?.totals?.diamonds?.SettingAmount +
                                      e?.totals?.colorstone?.SettingAmount) /
                                    result?.header?.CurrencyExchRate
                                  )
                                  : ""}
                              </div>
                            </div>
                          )}
                        {e?.totals?.finding?.SettingAmount !== 0 && (
                          <div className="d-flex w-100">
                            <div className="lcol1_pcls start_center_pcls pdl_pcls text-break">
                              {rateAmount ? "Labour" : ""}
                            </div>
                            <div className="lcol1_pcls end_pcls pdr_pcls text-break">
                              {rateAmount
                                ? formatAmount(
                                  e?.totals?.finding?.SettingRate
                                )
                                : ""}
                            </div>
                            <div className="lcol1_pcls end_pcls pdr_pcls">
                              {rateAmount
                                ? formatAmount(
                                  e?.totals?.finding?.SettingAmount /
                                  result?.header?.CurrencyExchRate
                                )
                                : ""}
                            </div>
                          </div>
                        )}

                        {e?.TotalDiamondHandling !== 0 && (
                          <div className="d-flex w-100">
                            <div className="w-50 start_center_pcls pdl_pcls">
                              {rateAmount ? "Handling" : ""}
                            </div>
                            <div className="w-50 end_pcls pdr_pcls">
                              {rateAmount
                                ? formatAmount(
                                  e?.TotalDiamondHandling /
                                  result?.header?.CurrencyExchRate
                                )
                                : ""}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="d-flex w-100 btop_pcls bg_pcls fw-bold">
                        <div className="w-100 end_pcls pdr_pcls">
                          &nbsp;
                          {rateAmount
                            ? e?.OtherCharges +
                            e?.TotalDiamondHandling +
                            e?.totals?.misc?.IsHSCODE_1_amount +
                            e?.totals?.misc?.IsHSCODE_2_amount +
                            e?.totals?.misc?.IsHSCODE_3_amount +
                            e?.totals?.diamonds?.SettingAmount +
                            e?.totals?.colorstone?.SettingAmount +
                            e?.totals?.finding?.SettingAmount +
                            e?.MakingAmount !==
                            0 &&
                            formatAmount(
                              (e?.OtherCharges +
                                e?.TotalDiamondHandling +
                                e?.totals?.misc?.IsHSCODE_1_amount +
                                e?.totals?.misc?.IsHSCODE_2_amount +
                                e?.totals?.misc?.IsHSCODE_3_amount +
                                e?.totals?.diamonds?.SettingAmount +
                                e?.totals?.colorstone?.SettingAmount +
                                e?.totals?.finding?.SettingAmount +
                                e?.MakingAmount +
                                e?.totals?.metal?.IsNotPrimaryMetalSettingAmount) /
                              result?.header?.CurrencyExchRate
                            )
                            : ""}
                        </div>
                      </div>
                    </div>

                    <div className="col7_pcls   d-flex flex-column justify-content-between">
                      <div className="start_pcls pdr_pcls fw-bold">
                        {rateAmount
                          ? formatAmount(
                            e?.UnitCost /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                      <div className="start_pcls btop_pcls bg_pcls pdr_pcls fw-bold">
                        &nbsp;
                        {rateAmount
                          ? formatAmount(
                            e?.UnitCost /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* main total */}
              <div
                className="d-flex thead_pcls bbottom_pcls tb_fs_pcls pbia_pcl3"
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
                      {rateAmount
                        ? formatAmount(
                          result?.mainTotal?.diamonds?.Amount /
                          result?.header?.CurrencyExchRate
                        )
                        : ""}
                    </div>
                  </div>
                </div>
                <div className="col4_pcls bright_pcls">
                  <div className="d-flex w-100">
                    <div className="mcol1_pcls  "></div>
                    <div className="mcol2_pcls end_pcls pdr_pcls ">
                      {fixedValues((result?.mainTotal?.grosswt), 3)}
                    </div>
                    <div className="mcol3_pcls end_pcls pdr_pcls ">
                      {(
                        result?.mainTotal?.NetWt + result?.mainTotal?.LossWt
                      )?.toFixed(3)}
                    </div>
                    <div
                      className="end_pcls pdr_pcls"
                      style={{ width: "45%" }}
                    >
                      {formatAmount((result?.mainTotal?.metal?.Amount + result?.mainTotal?.finding?.Amount) / result?.header?.CurrencyExchRate, 2)}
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
                      {rateAmount
                        ? formatAmount(
                          (result?.mainTotal?.misc?.IsHSCODE_0_amount +
                            result?.mainTotal?.colorstone?.Amount) /
                          result?.header?.CurrencyExchRate
                        )
                        : ""}
                    </div>
                  </div>
                </div>
                <div className="col6_pcls bright_pcls">
                  <div className="d-flex w-100">
                    <div className="w-100 end_pcls pdr_pcls">
                      {rateAmount
                        ? formatAmount(
                          (result?.mainTotal?.OtherCharges +
                            result?.mainTotal?.TotalDiamondHandling +
                            result?.mainTotal?.diamonds?.SettingAmount +
                            result?.mainTotal?.colorstone?.SettingAmount +
                            result?.mainTotal?.finding?.SettingAmount +
                            result?.mainTotal?.MakingAmount +
                            result?.mainTotal?.misc?.IsHSCODE_1_amount +
                            result?.mainTotal?.misc?.IsHSCODE_2_amount +
                            result?.mainTotal?.misc?.IsHSCODE_3_amount +
                            result?.mainTotal?.metal?.IsNotPrimaryMetalSettingAmount) /
                          result?.header?.CurrencyExchRate
                        )
                        : ""}
                    </div>
                  </div>
                </div>
                <div className="col7_pcls end_pcls pdr_pcls">
                  {rateAmount
                    ? formatAmount(
                      (result?.mainTotal?.TotalAmount +
                        result?.mainTotal?.DiscountAmt) /
                      result?.header?.CurrencyExchRate
                    )
                    : ""}
                </div>
              </div>

              {/* taxes and grand total */}
              <div
                className="d-flex tb_fs_pcls justify-content-end align-items-center pbia_pcl3"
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
                      >Total Discount

                      </div>
                      <div
                        style={{ width: "50%" }}
                        className="end_pcls pdr_pcls"
                      >
                        {rateAmount
                          ? formatAmount(
                            result?.mainTotal?.DiscountAmt /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                  )}
                  <div className="w-100 d-flex align-items-center tb_fs_pcls">
                    <div
                      style={{ width: "50%" }}
                      className="end_pcls pdr_pcls"
                    >
                      Total Amount
                    </div>
                    <div
                      style={{ width: "50%" }}
                      className="end_pcls pdr_pcls"
                    >
                      {rateAmount
                        ? formatAmount(
                          result?.mainTotal?.TotalAmount /
                          result?.header?.CurrencyExchRate
                        )
                        : ""}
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
                          {rateAmount ? formatAmount(e?.amount) : ""}
                        </div>
                      </div>
                    );
                  })}
                  <div className="w-100 d-flex align-items-center tb_fs_pcls">
                    <div
                      style={{ width: "50%" }}
                      className="end_pcls pdr_pcls"
                    >
                      {decimalPart < 0.5 ? "Less" : "Add"}
                    </div>
                    <div
                      style={{ width: "50%" }}
                      className="end_pcls pdr_pcls"
                    >
                      {rateAmount
                        ? formatAmount(
                          decimalPart > 0.5 ? 1 - decimalPart : decimalPart
                        )
                        : ""}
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
                        {rateAmount
                          ? formatAmount(
                            result?.header?.FreightCharges /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                  )}
                  <div className="w-100 d-flex align-items-center tb_fs_pcls fw-bold">
                    <div
                      style={{ width: "50%" }}
                      className="end_pcls pdr_pcls"
                    >
                      Final Amount
                    </div>
                    <div
                      style={{ width: "50%" }}
                      className="end_pcls pdr_pcls"
                    >
                      {rateAmount ? formatAmount(roundedAmount) : ""}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* footer & summary */}
            <div className="d-flex justify-content-between tb_fs_pcls mt-1 summarydp10 pbia_pcl3">
              <div className="d-flex flex-column sumdp10 minH_sum_pcl3">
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
                        {fixedValues(result?.mainTotal?.metal?.Weight + result?.mainTotal?.finding?.Wt - result?.mainTotal?.LossWt, 3)}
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
                        {result?.mainTotal?.diamonds?.Pcs} /{" "}
                        {result?.mainTotal?.diamonds?.Wt?.toFixed(3)} cts
                      </div>
                    </div>
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">STONE WT</div>
                      <div className="w-50 end_dp10 pe-1">
                        {result?.mainTotal?.colorstone?.Pcs} /{" "}
                        {result?.mainTotal?.colorstone?.Wt?.toFixed(3)} cts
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
                            {fixedValues(e?.TotalAmount / result?.header?.CurrencyExchRate, 2)}
                          </p>
                        </div>
                      )
                    })}
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">
                        {rateAmount ? "DIAMOND" : ""}
                      </div>
                      <div className="w-50 end_dp10">
                        {rateAmount
                          ? formatAmount(
                            result?.mainTotal?.diamonds?.Amount /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">
                        {rateAmount ? "CST" : ""}
                      </div>
                      <div className="w-50 end_dp10">
                        {rateAmount
                          ? formatAmount(
                            result?.mainTotal?.colorstone?.Amount /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">
                        {rateAmount ? "MISC" : ""}
                      </div>
                      <div className="w-50 end_dp10">
                        {rateAmount
                          ? formatAmount(
                            result?.mainTotal?.misc?.IsHSCODE_0_amount /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">
                        {rateAmount ? "MAKING" : ""}{" "}
                      </div>
                      <div className="w-50 end_dp10">
                        {rateAmount
                          ? formatAmount(
                            (result?.mainTotal?.MakingAmount +
                              result?.mainTotal?.metal?.IsNotPrimaryMetalSettingAmount +
                              result?.mainTotal?.diamonds?.SettingAmount +
                              result?.mainTotal?.colorstone
                                ?.SettingAmount) /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">
                        {rateAmount ? "OTHER" : ""}{" "}
                      </div>
                      <div className="w-50 end_dp10">
                        {rateAmount
                          ? formatAmount(
                            result?.mainTotal?.OtherCharges /
                            result?.header?.CurrencyExchRate
                          )
                          : ""}
                      </div>
                    </div>
                    <div className="d-flex justify-content-between px-1">
                      <div className="w-50 fw-bold">
                        {rateAmount
                          ? decimalPart < 0.5
                            ? "LESS"
                            : "ADD"
                          : ""}
                      </div>
                      <div className="w-50 end_dp10">
                        {rateAmount
                          ? formatAmount(
                            decimalPart > 0.5
                              ? 1 - decimalPart
                              : decimalPart
                          )
                          : ""}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="bg_dp10 h_bd10 ball_dp10 d-flex fsgdp10 tb_fs_pcls ">
                  <div className="w-50 h-100"></div>
                  <div className="w-50 h-100 d-flex align-items-center bl_dp10">
                    <div className="fw-bold w-50 px-1">
                      {rateAmount ? "TOTAL" : ""}
                    </div>
                    <div className="w-50 end_dp10 px-1">
                      {rateAmount ? formatAmount(roundedAmount) : ""}
                    </div>
                  </div>
                </div>
              </div>
              <div className="dia_sum_dp10 d-flex flex-column justify-content-between fsgdp10 minH_sum_pcl3">
                <div className="h_bd10 centerdp10 bg_dp10 fw-bold ball_dp10 tb_fs_pcls">
                  Diamond Detail
                </div>
                <div
                  className="h-100 d-flex flex-column bright_dp10 bl_dp10 pakinglist_31_botom_total"
                  style={{ minHeight: "100px" }}
                >
                  {diamondDetails?.map((e, i) => {
                    return (
                      <div
                        className="d-flex justify-content-between px-1 fsgdp10 tb_fs_pcls"
                        key={i}
                      >
                        <div className="fw-bold w-50 tb_fs_pcls spbrWord">
                          {e?.ShapeName} {e?.QualityName} {e?.Colorname}
                        </div>
                        <div className="w-50 end_dp10 tb_fs_pcls">
                          {e?.Pcs} / {e?.Wt?.toFixed(3)} cts
                        </div>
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
              <div className="rem_oth disColunm">
                <div className="h_bd10 centerdp10 bg_dp10 fw-bold ball_dp10 tb_fs_pcls">
                  OTHER DETAILS
                </div>
                <div className="d-flex flex-column justify-content-between w-100 px-1 ball_dp10 border-top-0 p-1">
                  <div className="d-flex">
                    <div className="w-50 fw-bold start_dp10 fsgdp10 tb_fs_pcls">
                      {rateAmount ? "RATE IN 24KT" : ""}
                    </div>
                    <div className="w-50 end_dp10 fsgdp10 tb_fs_pcls">
                      {rateAmount
                        ? result?.header?.MetalRate24K?.toFixed(2)
                        : ""}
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
                {result?.header?.PrintRemark === "" ? (
                  <div style={{ marginTop: "5px" }}></div>
                ) : (
                  <div className="fsgdp10" style={{ marginTop: "5px" }}>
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
              </div>
              <div className="disColunm check_dp10 ball_dp10 pb-1 fsgdp10 tb_fs_pcls1 minH_sum_pcl3">
                <div style={{ padding: "5px" }}>
                  <div className="w-100 fw-bold text-center">
                    Bank Details
                  </div>
                  <div className="d-flex w-100">
                    <span className="fw-bold spwdth">Bank name</span>:
                    <span className="spwdth1 spbrWord" style={{ marginLeft: "5px" }}>
                      {result?.header?.bankname}
                    </span>
                  </div>
                  <div className="d-flex w-100">
                    <span
                      className="fw-bold spwdth"
                      style={{ wordBreak: "normal" }}
                    >
                      Branch
                    </span>
                    :
                    <span className="spwdth1 spbrWord" style={{ marginLeft: "5px" }}>
                      {result?.header?.bankaddress}
                    </span>
                  </div>
                  <div className="d-flex w-100">
                    <span className="fw-bold spwdth">Account Name</span>:
                    <span className="spwdth1 spbrWord" style={{ marginLeft: "5px" }}>
                      {result?.header?.accountname}
                    </span>
                  </div>
                  <div className="d-flex w-100">
                    <span className="fw-bold spwdth">Account No </span>:
                    <span className="spwdth1 spbrWord" style={{ marginLeft: "5px" }}>
                      {result?.header?.accountnumber}
                    </span>
                  </div>
                  <div className="d-flex w-100">
                    <span className="fw-bold spwdth">RTGS NEFT IFSC </span>:
                    <span className="spwdth1 spbrWord" style={{ marginLeft: "5px" }}>
                      {result?.header?.rtgs_neft_ifsc}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="d-flex intru_qrC mt-1 pbia_pcl3">
              <div className="instruct">
                <p className="fw-bold">Terms & Condition:</p>
                <div
                  className="tb_fs_pclsINS"
                  dangerouslySetInnerHTML={{
                    __html: result?.header?.Declaration,
                  }}
                ></div>
              </div>
              <div className="qrCode">
              </div>
            </div>

            <div className="d-flex w-100 brall_pcls brtop_none min_heig pbia_pcl3">
              <div className="col-4 p-2 w-50 border-end align-items-center d-flex justify-content-end ali flex-column">
                <p className="fw-bold">Customer Signature</p>
              </div>
              <div className="col-4 p-2 w-50 d-flex align-items-center justify-content-between flex-column">
                <p className="fw-bold">
                  For {result?.header?.CompanyFullName}
                </p>
                <img
                  src={result?.header?.DigitalSignature}
                  height="80px"
                  width="80px"
                />
                <p className="fw-bold">Authorized Signature</p>
              </div>
            </div>

            {/* ===== Hidden Excel export table (not visible, not printed) ===== */}
            <div className="d-none">
              <ReactHTMLTableToExcel
                id="packinglist3am-xls-button"
                className="d-none"
                table="packinglist3am-table-to-xls"
                filename={`PackingList3AM_${result?.header?.InvoiceNo}_${Date.now()}`}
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