import React, { useEffect } from "react";
import "../../assets/css/prints/detailPrint1L.css";
import { useState } from "react";
import {
  NumberWithCommas,
  apiCall,
  brokarageDetail,
  checkMsg,
  fixedValues,
  handleImageError,
  handlePrint,
  isObjectEmpty,
  otherAmountDetail,
  taxGenrator,
  mergeMetals,
  mergeFindings,
  mergedBySeetingRate, mergeFindingsIntoPrimaryMetal
} from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import { cloneDeep } from "lodash";
import { OrganizeDataPrint } from "../../GlobalFunctions/OrganizeDataPrint";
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

const DetailPrint1L = ({ token, invoiceNo, printName, urls, evn, ApiVer }) => {
  const [loader, setLoader] = useState(true);
  const [json0Data, setJson0Data] = useState({});
  const [json1Data, setJson1Data] = useState([]);
  const [json1Data2, setJson1Data2] = useState([]);
  const [MetShpWise, setMetShpWise] = useState([]);
  const [notGoldMetalTotal, setNotGoldMetalTotal] = useState(0);
  const [notGoldMetalWtTotal, setNotGoldMetalWtTotal] = useState(0);
  const [json2data, setJson2data] = useState([]);

  const [brokarage, setBrokarage] = useState([]);
  const [msg, setMsg] = useState("");
  const [total, setTotal] = useState({
    diamondPcs: 0,
    diamondWt: 0,
    diamondAmount: 0,
    metalWt: 0,
    metalNL: 0,
    metalAmount: 0,
    colorStonePcs: 0,
    colorStoneWt: 0,
    colorStoneAmount: 0,
    totalAmount: 0,
    discountTotalAmount: 0,
    sgstAmount: 0,
    cgstAmount: 0,
    withoutDiscountTotalAmount: 0,
    withDiscountTaxAmount: 0,
    labourAmount: 0,
    netWt: 0,
  });
  const [summary, setSummary] = useState({
    gold24Kt: 0,
    grossWt: 0,
    gDWt: 0,
    netWt: 0,
    diamondWt: 0,
    diamondpcs: 0,
    stoneWt: 0,
    stonePcs: 0,
    metalAmount: 0,
    diamondAmount: 0,
    colorStoneAmount: 0,
    makingAmount: 0,
    otherCharges: 0,
    addLess: 0,
    total: 0,
  });
  const [totalMetalWts, settotalMetalWts] = useState(0);
  const [address, setAddress] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [checkBox, setCheckBox] = useState({
    image: true,
    brokarage: true,
  });

  const [finalD, setFinalD] = useState({});


  const [diamondDetails, setDiamondDetails] = useState([]);
  const [isImageWorking, setIsImageWorking] = useState(true);

  const handleImageErrors = () => {
    setIsImageWorking(false);
  };

  const handleChange = (e) => {
    const { name, checked } = e?.target;
    setCheckBox({ ...checkBox, [name]: checked });
  };

  // ---- Excel export trigger ----
  const handleExcelExport = () => {
    const btn = document.getElementById("detailprint1l-xls-button");
    if (btn) btn.click();
  };

  const loadData = (data) => {
    let label = data?.BillPrint_Json[0]?.Printlable?.split("\r\n");
    setAddress(label);
    setJson0Data(data?.BillPrint_Json[0]);
    setJson1Data2(data?.BillPrint_Json2);
    setJson2data(data?.BillPrint_Json2);
    setLoader(false);
    let datas = OrganizeDataPrint(data?.BillPrint_Json[0], data?.BillPrint_Json1, data?.BillPrint_Json2);

    let met_shp_arr = MetalShapeNameWiseArr(datas?.json2);

    setMetShpWise(met_shp_arr);
    let tot_met = 0;
    let tot_met_wt = 0;

    met_shp_arr?.forEach((e) => {
      tot_met += e?.Amount;
      tot_met_wt += e?.metalfinewt;
    })

    setNotGoldMetalWtTotal(tot_met_wt)
    setNotGoldMetalTotal(tot_met);

    let finalArr = [];
    let totalMetalWt = 0;
    let miscChargesTotals = 0
    datas?.resultArray?.map((e) => {
      let primaryMetalWt = 0;
      let otherMisc = e?.OtherCharges + e?.MiscAmount + e?.TotalDiamondHandling;
      let findMetal = e?.metal?.find((ele) => ele?.IsPrimaryMetal === 1);
      if (findMetal !== undefined) {
        primaryMetalWt = findMetal?.Wt;
        totalMetalWt += findMetal?.Wt;
      }

      if (e?.diamonds && Array.isArray(e.diamonds)) {

        let groupedDiamonds = e?.diamonds.reduce((acc, diamond) => {
          const key = `${diamond?.MaterialTypeName}-${diamond?.ShapeName}-${diamond?.QualityName}-${diamond?.Colorname}-${diamond?.SizeName}`;

          if (acc[key]) {
            acc[key].Pcs += diamond?.Pcs || 0;
            acc[key].Wt += diamond?.Wt || 0;
            acc[key].Amount += diamond?.Amount || 0;
          } else {
            acc[key] = { ...diamond };
          }

          return acc;
        }, {});
        let diamondsAfterGrouping = Object.values(groupedDiamonds);

        diamondsAfterGrouping.sort((a, b) => {
          const sizeA = a.SizeName;
          const sizeB = b.SizeName;

          const isStringA = isNaN(parseFloat(sizeA));
          const isStringB = isNaN(parseFloat(sizeB));

          if (isStringA && isStringB) {
            return sizeA.localeCompare(sizeB);
          }

          if (isStringA) {
            return -1;
          }
          if (isStringB) {
            return 1;
          }

          const numA = parseFloat(sizeA);
          const numB = parseFloat(sizeB);
          return numA - numB;
        });

        e.diamonds = diamondsAfterGrouping;
      }

      let obj = cloneDeep(e);
      let miscChargesTotal = e?.OtherCharges + e?.TotalDiamondHandling
      let miscChargesss = 0;
      let miscCharges = data?.BillPrint_Json2?.filter((ele) => {
        if (ele?.MasterManagement_DiamondStoneTypeid === 3) {
          if (ele?.IsHSCOE !== 0 && ele?.StockBarcode === e?.SrJobno) {
            miscChargesTotal += ele?.Amount;
            return ele
          } else if (ele?.IsHSCOE === 0 && ele?.StockBarcode === e?.SrJobno) {
            miscChargesss += ele?.Amount;
            miscChargesTotal += ele?.Amount;
          }
        }
      });


      miscChargesTotals += miscChargesTotal;
      obj.primaryMetalWt = primaryMetalWt;
      obj.otherMisc = otherMisc;
      obj.miscCharges = miscCharges;
      obj.miscChargesTotal = miscChargesTotal;
      obj.miscChargesss = miscChargesss
      finalArr.push(obj);
    })
    datas.mainTotal.miscChargesTotals = miscChargesTotals
    settotalMetalWts(totalMetalWt);
    datas.resultArray = finalArr;
    setFinalD(datas);
    let brok = brokarageDetail(data?.BillPrint_Json[0]?.Brokerage);
    setBrokarage(brok);
    let diamondDetail = [];
    data?.BillPrint_Json2?.forEach((e) => {
      if (e?.MasterManagement_DiamondStoneTypeid === 1) {
        let findDiamond =
          diamondDetail?.findIndex(
            (ele) =>
              ele?.ShapeName === e?.ShapeName
              && ele?.QualityName === e?.QualityName
              && ele?.Colorname === e?.Colorname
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
      let arr = findRND;
      let anotherArr = remaingDia;
      let obj = { ...anotherArr[0] };
      anotherArr?.reduce((acc, cobj) => {
        obj.Pcs += cobj?.Pcs;
        obj.Wt += cobj?.Wt;
        obj.Amount += cobj?.Amount;
      }, obj);
      obj.ShapeName = "OTHER";
      resultArr = [...arr, obj];
    } else {
      let arr = [...findRND];
      let smallArr = [...remaingDia];
      let largeArr = [...remaingDia];
      let finalArr = [...arr, ...smallArr];
      let finalArrRND = [];
      finalArr?.forEach((ele) => {
        if (ele?.ShapeName === "RND") {
          finalArrRND.push(ele);
        }
      })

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
      resultArr = [...finalArrRND, obj];
    }

    setDiamondDetails(resultArr);
  };

  useEffect(() => {
    const sendData = async () => {
      try {
        const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
        if (data?.Status === "200") {
          let isEmpty = isObjectEmpty(data?.Data);
          if (!isEmpty) {
            loadData(data?.Data);
            let arr = organizeDataSample(
              data?.Data?.BillPrint_Json[0],
              data?.Data?.BillPrint_Json1,
              data?.Data?.BillPrint_Json2
            );

            setJson1Data(arr);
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

  const organizeDataSample = (hr, ar1, ar2) => {
    let resultArr = [];
    let totals = {
      diamondPcs: 0,
      diamondWt: 0,
      diamondAmount: 0,
      metalWt: 0,
      metalNL: 0,
      metalAmount: 0,
      colorStonePcs: 0,
      colorStoneWt: 0,
      colorStoneAmount: 0,
      totalAmount: 0,
      discountTotalAmount: 0,
      sgstAmount: 0,
      cgstAmount: 0,
      withoutDiscountTotalAmount: 0,
      withDiscountTaxAmount: 0,
      labourAmount: 0,
      netWt: 0,
    };

    let summary = {
      gold24Kt: 0,
      grossWt: 0,
      gDWt: 0,
      netWt: 0,
      diamondWt: 0,
      diamondpcs: 0,
      stoneWt: 0,
      stonePcs: 0,
      metalAmount: 0,
      diamondAmount: 0,
      colorStoneAmount: 0,
      makingAmount: 0,
      otherCharges: 0,
      addLess: 0,
      total: 0,
    };

    // eslint-disable-next-line array-callback-return
    ar1?.map((e) => {
      let metalWt = 0;
      summary.gold24Kt = summary.gold24Kt + e?.PureNetWt;
      let totalAmounts = e?.DiscountAmt + e?.TotalAmount;
      let OtherAmountDetail = otherAmountDetail(e?.OtherAmtDetail);
      let totalOther =
        e?.OtherCharges + e?.MiscAmount + e?.TotalDiamondHandling;
      totals.labourAmount +=
        e?.MakingAmount + e?.TotalCsSetcost + e?.TotalDiaSetcost;
      let obj = { ...e };
      obj.OtherAmountDetail = OtherAmountDetail;
      obj.totalOther = totalOther;
      obj.SettingAmount = 0;
      let diamondArr = [];
      let metalArr = [];
      let colorStoneArr = [];
      let otherMisc = e?.OtherCharges + e?.MiscAmount + e?.TotalDiamondHandling;
      let primaryMetalWt = 0;
      let diamondsTotal = {
        Pcs: 0,
        Wt: 0,
        Amount: 0,
        RMwt: 0,
      };
      let metalTotal = {
        Pcs: 0,
        Wt: 0,
        Amount: 0,
      };
      let colorStonesTotal = {
        Pcs: 0,
        Wt: 0,
        Amount: 0,
      };
      let discountTotalAmount = 0;

      // eslint-disable-next-line array-callback-return
      ar2?.map((el) => {
        if (e?.SrJobno === el?.StockBarcode) {
          if (el?.MasterManagement_DiamondStoneTypeid === 1) {
            diamondArr.push(el);
            diamondsTotal.Pcs += el?.Pcs;
            diamondsTotal.Wt += el?.Wt;
            diamondsTotal.Amount += el?.Amount;
            diamondsTotal.RMwt += el?.RMwt;
            totals.diamondPcs += el?.Pcs;
            totals.diamondWt += el?.Wt;
            totals.diamondAmount += el?.Amount;
            summary.diamondWt += el?.Wt;
            summary.diamondpcs += el?.Pcs;
            summary.diamondAmount += el?.Amount;
            metalWt += el?.Wt;
          }
          if (el?.MasterManagement_DiamondStoneTypeid === 4) {
            metalArr.push(el);
            metalTotal.Pcs += el?.Pcs;
            metalTotal.Wt += el?.Wt;
            metalTotal.Amount += el?.Amount;
            if (el?.IsPrimaryMetal === 1) {
              primaryMetalWt += el?.Wt;
            }
            totals.metalAmount += el?.Amount;
            summary.metalAmount += el?.Amount;
          }
          if (el?.MasterManagement_DiamondStoneTypeid === 2) {
            colorStoneArr.push(el);
            colorStonesTotal.Pcs += el?.Pcs;
            colorStonesTotal.Wt += el?.Wt;
            colorStonesTotal.Amount += el?.Amount;
            totals.colorStonePcs += el?.Pcs;
            totals.colorStoneWt += el?.Wt;
            totals.colorStoneAmount += el?.Amount;
            summary.stoneWt += el?.Wt;
            summary.stonePcs += el?.Pcs;
            summary.colorStoneAmount += el?.Amount;
          }
          obj.SettingAmount += el?.SettingAmount;
          summary.makingAmount += el?.SettingAmount;
        }
      });

      metalWt = metalWt / 5 + e?.NetWt;
      totals.metalWt += metalWt;
      metalTotal.Wt = metalWt;
      discountTotalAmount = e?.TotalAmount;
      summary.grossWt += e?.grosswt;
      summary.gDWt += e?.MetalDiaWt + e?.DiamondCTWwithLoss / 5;
      summary.netWt += e?.NetWt;
      summary.makingAmount += e?.MakingAmount;
      summary.otherCharges += totalOther;
      obj.diamonds = diamondArr;
      obj.primaryMetalWt = primaryMetalWt;
      obj.metals = metalArr;
      obj.colorStones = colorStoneArr;
      obj.diamondsTotal = diamondsTotal;
      obj.metalTotal = metalTotal;
      obj.colorStonesTotal = colorStonesTotal;
      obj.discountTotalAmount = discountTotalAmount;
      obj.totalAmounts = totalAmounts;
      obj.otherMisc = otherMisc;
      if (obj.metals[0]) {
        obj.metals[0].Wt = metalWt;
      }
      totals.totalAmount += e?.TotalAmount;
      totals.discountTotalAmount += obj?.DiscountAmt;
      totals.withoutDiscountTotalAmount += e?.TotalAmount;
      totals.netWt += e?.NetWt + e?.LossWt;
      resultArr.push(obj);
    });
    summary.addLess = hr?.AddLess;
    summary.total =
      summary?.metalAmount +
      summary?.diamondAmount +
      summary?.colorStoneAmount +
      summary?.makingAmount +
      summary?.otherCharges +
      summary?.addLess;
    totals.cgstAmount = (totals?.withoutDiscountTotalAmount * hr?.CGST) / 100;
    totals.sgstAmount = (totals?.withoutDiscountTotalAmount * hr?.SGST) / 100;
    let taxValue = taxGenrator(hr, totals?.totalAmount);
    setTaxes(taxValue);
    taxValue?.length > 0 &&
      taxValue.forEach((e) => {
        totals.withDiscountTaxAmount += +e?.amount;
      });
    totals.withDiscountTaxAmount +=
      hr?.AddLess + totals?.totalAmount - hr?.Privilege_discount;
    setSummary(summary);
    setTotal(totals);
    return resultArr;
  };

  const d = json1Data2?.reduce((grouped, ee) => {
    if (
      ee?.MasterManagement_DiamondStoneTypeid === 1 &&
      ee?.ShapeName === "Round"
    ) {
      const key = `${ee?.ShapeName} ${ee?.QualityName} ${ee?.Colorname}`;

      if (!grouped[key]) {
        grouped[key] = [];
      }

      grouped[key].push(ee);
    }
    return grouped;
  }, {});

  const er = json1Data2?.reduce((grouped, ei) => {
    if (
      ei?.MasterManagement_DiamondStoneTypeid === 1 &&
      ei?.ShapeName !== "Round"
    ) {
      const key = `${ei?.ShapeName} ${ei?.QualityName} ${ei?.Colorname}`;

      if (!grouped[key]) {
        grouped[key] = [];
      }

      grouped[key].push(ei);
    }
    return grouped;
  }, {});

  const calculatedData = [];
  const calData = [];

  for (const key in d) {
    if (d.hasOwnProperty(key)) {
      const group = d[key];

      const totalPcs = group?.reduce((sum, item) => sum + item.Pcs, 0);
      const totalWt = group?.reduce((sum, item) => sum + item.Wt, 0);

      calculatedData.push({
        ShapeName: key,
        totalPcs,
        totalWt,
      });
    }
  }
  for (const key in er) {
    if (er.hasOwnProperty(key)) {
      const group = er[key];

      const totalPcs = group.reduce((sum, item) => sum + item.Pcs, 0);
      const totalWt = group.reduce((sum, item) => sum + item.Wt, 0);

      calData.push({
        ShapeName: key,
        totalPcs,
        totalWt,
      });
    }
  }
  let totalPcs1 = 0;
  let totalWt1 = 0;

  for (const obj of calData) {
    totalPcs1 += obj.totalPcs;
    totalWt1 += obj.totalWt;
  }
  let other = {
    ShapeName: "OTHER",
    totalPcs: totalPcs1,
    totalWt: totalWt1,
  };

  calculatedData.push(other);

  const Multimetal_summary = Object.values(
    (finalD?.json2 || [])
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

  const MetalData = Object.values(
    json2data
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

    return extraCharge / (finalD?.CurrencyExchRate || 1);
  };

  const GrandfinalAmount =
    finalD?.resultArray?.reduce((sum, e) => sum + calcFinalAmount(e), 0) || 0;

  // =====================================================================
  // ===================== EXCEL TABLE (hidden) ==========================
  // =====================================================================
  const renderExcelTable = () => {
    const R = json0Data?.CurrencyExchRate || 1;

    const B = "1px solid #000";
    const bgColor = { backgroundColor: "#F5F5F5" };
    const bgHead = { backgroundColor: "#E8E8E8" };
    const cellB = { border: B, verticalAlign: "top" };
    const right = { textAlign: "right" };
    const center = { textAlign: "center" };
    const wrap = { wordBreak: "break-word", overflowWrap: "break-word", wordWrap: "break-word" };
    const bold = { fontWeight: "bold" };
    const tb = { ...cellB, ...bgColor };

    // Columns: Sr(1) Design(1) Diamond(6) Metal(5) Stone(6) Other(1) Labour(2) Total(1)
    const N = 23;

    // ---------- summary lists ----------
    const weights = [];
    MetalData?.forEach((e) => weights.push({ l: `FINE ${e?.ShapeName}`, v: `${fixedValues(e?.TotalPureWt, 3)} gm` }));
    weights.push({ l: "GROSS WT", v: `${fixedValues(summary?.grossWt, 3)} gm` });
    weights.push({ l: "*(G+D) WT", v: `${NumberWithCommas(finalD?.mainTotal?.netwt + (finalD?.mainTotal?.diamonds?.Wt / 5), 3)} gm` });
    weights.push({ l: "NET WT", v: `${fixedValues(finalD?.mainTotal?.metal?.Weight + finalD?.mainTotal?.finding?.Wt, 3)} gm` });
    weights.push({ l: "DIAMOND WT", v: `${NumberWithCommas(finalD?.mainTotal?.diamonds?.Pcs, 0)} / ${NumberWithCommas(finalD?.mainTotal?.diamonds?.Wt, 3)} cts` });
    weights.push({ l: "STONE WT", v: `${NumberWithCommas(summary?.stonePcs, 0)} / ${fixedValues(summary?.stoneWt, 3)} cts` });
    if (json0Data?.Privilege_discount !== 0) {
      weights.push({ l: "Privilege Discount", v: `- ${json0Data?.Privilege_discount}` });
    }

    const amounts = [];
    MetalData?.forEach((e) => amounts.push({ l: e?.ShapeName, v: NumberWithCommas(e?.TotalAmount / R, 2) }));
    amounts.push({ l: "DIAMOND", v: NumberWithCommas(finalD?.mainTotal?.diamonds?.Amount, 2) });
    amounts.push({ l: "CST", v: NumberWithCommas(finalD?.mainTotal?.colorstone?.Amount, 2) });
    amounts.push({ l: "MAKING", v: NumberWithCommas(total?.labourAmount, 2) });
    amounts.push({ l: "OTHER", v: NumberWithCommas(finalD?.mainTotal?.miscChargesTotals, 2) });
    amounts.push({ l: json0Data?.AddLess < 0 ? "Less" : "Add", v: NumberWithCommas(summary?.addLess, 2) });

    const diaList = (diamondDetails || [])
      .filter((e) => e?.Wt !== undefined)
      .map((e) => ({
        l: e?.ShapeName === "OTHER" ? e?.ShapeName : `${e?.ShapeName} ${e?.QualityName} ${e?.Colorname}`,
        v: `${NumberWithCommas(e?.Pcs, 0)}/${NumberWithCommas(e?.Wt, 3)} Cts`,
      }));

    const otherList = [{ l: "RATE IN 24KT", v: NumberWithCommas(json0Data?.MetalRate24K, 2) }];

    const sumRows = Math.max(weights.length, amounts.length, diaList.length, otherList.length);
    const grandTotalText = NumberWithCommas(total?.withDiscountTaxAmount / R, 2);

    // ---------- bill / ship / right blocks ----------
    const clean = (arr) => arr.filter((x) => x !== undefined && x !== null && String(x).trim() !== "" && String(x).trim() !== "-");
    const billLines = clean([
      json0Data?.lblBillTo,
      json0Data?.customerfirmname,
      json0Data?.customerAddress2,
      json0Data?.customerAddress1,
      json0Data?.customerAddress3,
      `${json0Data?.customercity || ""}${json0Data?.customerpincode || ""}`,
      json0Data?.customeremail1,
      json0Data?.vat_cst_pan,
      json0Data?.Cust_CST_STATE || json0Data?.Cust_CST_STATE_No
        ? `${json0Data?.Cust_CST_STATE || ""}-${json0Data?.Cust_CST_STATE_No || ""}`
        : "",
    ]);
    const shipLines = clean([
      "Ship To,",
      json0Data?.customerfirmname,
      json0Data?.CustName,
      json0Data?.customerstreet,
      `${json0Data?.customercity || ""} ${json0Data?.State || ""}`,
      `${json0Data?.CompanyCountry || ""}-${json0Data?.PinCode || ""}`,
      `Mobile No : ${json0Data?.customermobileno || ""}`,
    ]);
    const rightLines = [];
    rightLines.push({ l: "BILL NO : ", v: json0Data?.InvoiceNo });
    rightLines.push({ l: "DATE : ", v: json0Data?.EntryDate });
    if (json0Data?.HSN_No !== "") rightLines.push({ l: "HSN : ", v: json0Data?.HSN_No });
    const custRows = Math.max(billLines.length, shipLines.length, rightLines.length);

    // ---------- bottom ----------
    const createdSpan = Math.floor(N / 2);
    const checkedSpan = N - createdSpan;

    return (
      <table id="detailprint1l-table-to-xls" style={{ borderCollapse: "collapse" }}>
        <tbody>
          {/* ---------- Header ---------- */}
          <tr>
            <td colSpan={N} style={{ ...bold, fontSize: "16px", ...bgHead }}>
              {json0Data?.PrintHeadLabel || NB}
            </td>
          </tr>

          <tr>
            <td colSpan={N - 6} style={bold}>{json0Data?.CompanyFullName}</td>
            <td colSpan={6} rowSpan={7} style={{ textAlign: "right", verticalAlign: "top" }} width={150} height={120}>
              {isImageWorking && json0Data?.PrintLogo !== "" && (
                <img src={json0Data?.PrintLogo} alt="" onError={handleImageErrors} width={120} height={120} />
              )}
            </td>
          </tr>
          <tr><td colSpan={N - 6}>{json0Data?.CompanyAddress || NB}</td></tr>
          <tr><td colSpan={N - 6}>{json0Data?.CompanyAddress2 || NB}</td></tr>
          <tr>
            <td colSpan={N - 6}>
              {json0Data?.CompanyCity}-{json0Data?.CompanyPinCode}, {json0Data?.CompanyState}({json0Data?.CompanyCountry})
            </td>
          </tr>
          <tr><td colSpan={N - 6}>{`T ${json0Data?.CompanyTellNo || ""}`}</td></tr>
          <tr><td colSpan={N - 6}>{json0Data?.CompanyEmail} | {json0Data?.CompanyWebsite}</td></tr>
          <tr>
            <td colSpan={N - 6}>
              {json0Data?.Company_VAT_GST_No} | {json0Data?.Company_CST_STATE}-{json0Data?.Company_CST_STATE_No} | PAN-{json0Data?.Pannumber}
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
            <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Stone</th>
            <th rowSpan={2} width={80} style={{ ...cellB, ...bgHead, ...center }}>Other Amount</th>
            <th colSpan={2} style={{ ...cellB, ...bgHead, ...center }}>Labour</th>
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
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>*Wt</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>N+L</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
            <th width={50} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
            <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
          </tr>

          {/* ---------- Rows ---------- */}
          {finalD?.resultArray?.map((e, i) => {
            const mergedMetals = mergeMetals(e?.metal);
            const mergedFindings = mergeFindings(e?.finding);
            const mergedBySettingRate = mergedBySeetingRate(mergedFindings);
            const totalSetAmt = mergedFindings.reduce((sum, item) => sum + (Number(item?.SettingAmount) || 0), 0);
            const { findings: finalFindings, metals: finalMetals } =
              mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);

            const hasDiscount = e?.Discount !== 0;
            const rowSpan = hasDiscount ? 3 : 2;

            // Diamond lines
            const diaLines = (e?.diamonds || []).map((ele) => ({
              code: `${ele?.MaterialTypeName !== "" ? ele?.MaterialTypeName : ""} ${ele?.ShapeName} ${ele?.QualityName} ${ele?.Colorname}`,
              size: ele?.SizeName,
              pcs: NumberWithCommas(ele?.Pcs, 0),
              wt: fixedValues(ele?.Wt, 3),
              rate: NumberWithCommas(ele?.Rate, 2),
              amount: NumberWithCommas(ele?.Amount / R, 2),
            }));

            // Metal + finding lines
            const metalLines = [];
            finalMetals?.forEach((ele, ind) => {
              metalLines.push({
                q: `${ele?.ShapeName} ${ele?.QualityName}`,
                wt:
                  ele?.IsPrimaryMetal == 1
                    ? (ind === 0
                      ? NumberWithCommas(e?.NetWt + (e?.totals?.diamonds?.Wt / 5), 3)
                      : NumberWithCommas(ele?.Weight, 3))
                    : "",
                nl: NumberWithCommas(ele?.Weight, 3),
                rate: ele?.Rate?.toFixed(2),
                amount: (ele?.Amount / R)?.toFixed(2),
              });
            });
            const primaryRate = e?.metal?.filter((m) => m?.IsPrimaryMetal === 1)[0]?.Rate;
            finalFindings?.forEach((data) => {
              metalLines.push({
                q: e?.GroupJob !== "" ? "FINDING ACCESSORIES" : `${data?.FindingTypename} ${data?.QualityName}`,
                wt: "",
                nl: data?.Wt?.toFixed(3),
                rate: e?.GroupJob !== "" ? primaryRate?.toFixed(2) : data?.Rate?.toFixed(2),
                amount:
                  e?.GroupJob !== ""
                    ? (((primaryRate || 0) * (parseFloat(data?.Wt) || 0)) / R)?.toFixed(2)
                    : (data?.Amount / R)?.toFixed(2),
              });
            });

            // Stone lines
            const stoneLines = (e?.colorstone || []).map((ele) => ({
              code: `${ele?.ShapeName} ${ele?.QualityName} ${ele?.Colorname}`,
              size: ele?.SizeName,
              pcs: NumberWithCommas(ele?.Pcs, 0),
              wt: fixedValues(ele?.Wt, 3),
              rate: NumberWithCommas(ele?.Rate, 2),
              amount: NumberWithCommas(ele?.Amount / R, 2),
            }));

            // Labour lines (rate / amount stacked like print)
            const labourLines = [];
            labourLines.push({
              rate: e?.MaKingCharge_Unit !== 0 ? NumberWithCommas(e?.MaKingCharge_Unit, 2) : "",
              amount:
                e?.MakingAmount + e?.TotalCsSetcost + e?.TotalDiaSetcost !== 0
                  ? NumberWithCommas(e?.MakingAmount + e?.TotalCsSetcost + e?.TotalDiaSetcost, 2)
                  : "",
            });
            mergedMetals?.forEach(() => labourLines.push({ rate: "", amount: "" }));
            mergedBySettingRate?.forEach((val) =>
              labourLines.push({
                rate: val?.SettingRate ? val?.SettingRate?.toFixed(2) : "",
                amount: val?.SettingAmount ? val?.SettingAmount?.toFixed(2) : "",
              })
            );

            const otherAmt = e?.OtherCharges + e?.MiscAmount + e?.TotalDiamondHandling;
            const labourTot = e?.MakingAmount + totalSetAmt + e?.TotalCsSetcost + e?.TotalDiaSetcost;
            const unitCost = e?.UnitCost !== 0 ? NumberWithCommas(e?.UnitCost / R, 2) : NB;

            return (
              <React.Fragment key={i}>
                {/* ---- detail row ---- */}
                <tr>
                  <td rowSpan={rowSpan} style={{ ...cellB, ...center }}>{NumberWithCommas(i + 1, 0)}</td>

                  <td rowSpan={rowSpan} style={{ ...cellB, ...wrap }}>
                    <div>{e?.designno} &nbsp;&nbsp; {e?.SrJobno}</div>
                    <div style={right}>{e?.MetalColor}</div>
                    {checkBox?.image && e?.DesignImage ? (
                      <div style={center}>
                        <img src={e?.DesignImage} alt="design" width="80" height="80" onError={(ev) => handleImageError(ev)} />
                      </div>
                    ) : null}
                    {e?.CertificateNo !== "" && <div style={center}>Certification no. - {e?.CertificateNo}</div>}
                    {e?.HUID !== "" && <div style={center}>HUID - {e?.HUID}</div>}
                    <div style={{ ...center, ...bold }}>PO: {e?.PO}</div>
                    {e?.lineid !== "" && <div style={center}>{e?.lineid}</div>}
                    <div style={center}>Tunch : <b>{NumberWithCommas(e?.Tunch, 3)}</b></div>
                    {e?.CertificateNo !== "" && <div style={center}>Cert# <b>{e?.CertificateNo}</b></div>}
                    <div style={center}>Gross Wt: <b>{fixedValues(e?.grosswt, 3)}</b></div>
                    {e?.Size !== "" && e?.Size !== "-" && <div style={center}>Size: {e?.Size}</div>}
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
                        <div style={bold}>REMARK:</div>
                        <div style={bold}>{e?.JobRemark}</div>
                      </>
                    )}
                  </td>
                  <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="wt" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="nl" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="rate" /></td>
                  <td style={{ ...cellB, ...right, ...bold }}><Stack lines={metalLines} field="amount" /></td>

                  {/* Stone */}
                  <td style={{ ...cellB, ...wrap }}><Stack lines={stoneLines} field="code" /></td>
                  <td style={{ ...cellB, ...center }}><Stack lines={stoneLines} field="size" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="pcs" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="wt" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="rate" /></td>
                  <td style={{ ...cellB, ...right, ...bold }}><Stack lines={stoneLines} field="amount" /></td>

                  {/* Other amount */}
                  <td style={{ ...cellB, ...right }}>
                    {otherAmt !== 0 ? NumberWithCommas(otherAmt, 2) : NB}
                  </td>

                  {/* Labour */}
                  <td style={{ ...cellB, ...right }}><Stack lines={labourLines} field="rate" /></td>
                  <td style={{ ...cellB, ...right }}><Stack lines={labourLines} field="amount" /></td>

                  {/* Total */}
                  <td style={{ ...cellB, ...right, ...bold }}>{unitCost}</td>
                </tr>

                {/* ---- per job total row ---- */}
                <tr>
                  {/* Diamond totals */}
                  <td style={tb}>{NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.diamonds?.Pcs !== 0 ? NumberWithCommas(e?.totals?.diamonds?.Pcs, 0) : NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.diamonds?.Wt !== 0 ? fixedValues(e?.totals?.diamonds?.Wt, 3) : NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.diamonds?.Amount !== 0 ? NumberWithCommas(e?.totals?.diamonds?.Amount / R, 2) : NB}
                  </td>

                  {/* Metal totals */}
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.metal?.Wt !== 0 ? fixedValues(e?.NetWt + (e?.totals?.diamonds?.Wt / 5), 3) : NB}
                  </td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {fixedValues(e?.totals?.metal?.Weight + e?.totals?.finding?.Wt, 3)}
                  </td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.metal?.Amount !== 0
                      ? NumberWithCommas((e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) / R, 2)
                      : NB}
                  </td>

                  {/* Stone totals */}
                  <td style={tb}>{NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.colorstone?.Pcs !== 0 ? e?.totals?.colorstone?.Pcs : NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>{e?.totals?.colorstone?.Wt !== 0 ? fixedValues(e?.totals?.colorstone?.Wt, 3) : NB}</td>
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totals?.colorstone?.Amount !== 0 ? NumberWithCommas(e?.totals?.colorstone?.Amount / R, 2) : NB}
                  </td>

                  {/* Other total */}
                  <td style={{ ...tb, ...right, ...bold }}>
                    {e?.totalOther !== 0 ? NumberWithCommas((e?.OtherCharges + e?.MiscAmount) / R, 2) : NB}
                  </td>

                  {/* Labour total */}
                  <td style={tb}>{NB}</td>
                  <td style={{ ...tb, ...right, ...bold }}>
                    {labourTot !== 0 ? NumberWithCommas(labourTot, 2) : NB}
                  </td>

                  {/* Total */}
                  <td style={{ ...tb, ...right, ...bold }}>{unitCost}</td>
                </tr>

                {/* ---- discount row ---- */}
                {hasDiscount && (
                  <tr>
                    <td colSpan={11} style={tb}>{NB}</td>
                    <td colSpan={6} style={{ ...tb, ...right, ...bold }}>
                      Discount {NumberWithCommas(e?.Discount, 2)} % @Total Amount
                    </td>
                    <td style={tb}>{NB}</td>
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.DiscountAmt !== 0 ? NumberWithCommas(e?.DiscountAmt / R, 2) : NB}
                    </td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.TotalAmount !== 0 ? NumberWithCommas(e?.TotalAmount / R, 2) : NB}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}

          {/* ---------- Taxes / discount / add-less ---------- */}
          {(total?.discountTotalAmount !== 0 ||
            json0Data?.Privilege_discount !== 0 ||
            taxes?.length > 0 ||
            true) && (
              <>
                {total?.discountTotalAmount !== 0 && (
                  <tr>
                    <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
                    <td colSpan={3} style={right}>Total Discount</td>
                    <td style={{ ...right, borderRight: B }}>
                      {(total?.discountTotalAmount / R).toFixed(2)}
                    </td>
                  </tr>
                )}
                {json0Data?.Privilege_discount !== 0 && (
                  <tr>
                    <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
                    <td colSpan={3} style={right}>Privilege Card Discount</td>
                    <td style={{ ...right, borderRight: B }}>- {json0Data?.Privilege_discount}</td>
                  </tr>
                )}
                {taxes?.map((t, i) => (
                  <tr key={`tax-${i}`}>
                    <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
                    <td colSpan={3} style={right}>{t?.name} @ {t?.per}</td>
                    <td style={{ ...right, borderRight: B }}>{NumberWithCommas(t?.amount / R, 2)}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={N - 4} style={{ borderLeft: B, borderBottom: B }}>{NB}</td>
                  <td colSpan={3} style={{ ...right, borderBottom: B }}>{json0Data?.AddLess < 0 ? "Less" : "Add"}</td>
                  <td style={{ ...right, borderRight: B, borderBottom: B }}>
                    {json0Data?.AddLess / R}
                  </td>
                </tr>
              </>
            )}

          {/* ---------- Main total ---------- */}
          <tr>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...center, ...bold }}>Total</td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{NumberWithCommas(finalD?.mainTotal?.diamonds?.Pcs, 0)}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{NumberWithCommas(finalD?.mainTotal?.diamonds?.Wt, 3)}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(finalD?.mainTotal?.diamonds?.Amount / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(finalD?.mainTotal?.netwt + (finalD?.mainTotal?.diamonds?.Wt / 5), 3)}
            </td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(finalD?.mainTotal?.metal?.Weight + finalD?.mainTotal?.finding?.Wt, 3)}
            </td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas((finalD?.mainTotal?.metal?.Amount + finalD?.mainTotal?.finding?.Amount) / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{NumberWithCommas(total?.colorStonePcs, 0)}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{fixedValues(total?.colorStoneWt, 3)}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(total?.colorStoneAmount / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(finalD?.mainTotal?.miscChargesTotals / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas((total?.labourAmount + finalD?.mainTotal?.finding?.SettingAmount) / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(total?.withDiscountTaxAmount / R, 2)}
            </td>
          </tr>

          <tr><td colSpan={N}>{NB}</td></tr>

          {/* ---------- Summary block ---------- */}
          <tr>
            <td colSpan={8} style={{ ...cellB, ...bgColor, ...center, ...bold }}>SUMMARY</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>Diamond Detail</td>
            <td colSpan={5} style={{ ...cellB, ...bgColor, ...center, ...bold }}>OTHER DETAILS</td>
            {json0Data?.PrintRemark !== "" ? (
              <td colSpan={N - 18} style={{ ...cellB, ...bgColor, ...center, ...bold }}>REMARK</td>
            ) : (
              <td colSpan={N - 18}>{NB}</td>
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
                {k === 0 && json0Data?.PrintRemark !== "" ? (
                  <td
                    colSpan={N - 18}
                    rowSpan={sumRows + 1}
                    style={{ ...cellB, ...wrap }}
                    dangerouslySetInnerHTML={{ __html: json0Data?.PrintRemark }}
                  />
                ) : k === 0 ? (
                  <td colSpan={N - 18} rowSpan={sumRows + 1}>{NB}</td>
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

          {/* ---------- Terms ---------- */}
          {json0Data?.SalesRepPolicyTermsDescription !== "" && (
            <>
              <tr><td colSpan={N} style={bold}>TERMS INCLUDED:</td></tr>
              <tr>
                <td
                  colSpan={N}
                  style={{ verticalAlign: "top", ...wrap }}
                  dangerouslySetInnerHTML={{ __html: json0Data?.SalesRepPolicyTermsDescription }}
                />
              </tr>
            </>
          )}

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

          <tr>
            <td colSpan={N} style={{ color: "#6c757d" }}>
              ** THIS IS A COMPUTER GENERATED INVOICE AND KINDLY NOTIFY US IMMEDIATELY IN CASE YOU FIND ANY DISCREPANCY IN THE DETAILS OF TRANSACTIONS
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
        <div className="container containerDetailPrint1 pt-4 ">
          <div className="pad_60_allPrint">
            {/* buttons */}
            <div className="d-flex justify-content-end align-items-center print_sec_sum4 mb-4 pt-4">
              <div className="form-check d-flex align-items-center detailPrint1L_font_13">
                <input
                  className="border-dark me-2"
                  type="checkbox"
                  checked={checkBox?.image}
                  onChange={(e) => handleChange(e)}
                  name="image"
                />
                <label className="pt-1">With Image</label>
              </div>
              <div className="form-check detailPrint1L_font_14">
                <input
                  type="button"
                  className="btn_white blue mt-0"
                  value="Print"
                  onClick={(e) => handlePrint(e)}
                />
              </div>
              {/* Excel export button (after Print button) */}
              <div className="form-check detailPrint1L_font_14" style={{marginBottom:"0px"}}>
                <button
                  type="button"
                  style={{padding:"6px 11px"}}
                  className="btn btn-success  "
                  onClick={handleExcelExport}
                >
                  Excel
                </button>
              </div>
            </div>
            {/* header line*/}
            <div className="jewelleryPackingList mb-2 mt-2 recordDetailPrint1">
              <p className={`p-2 fw-bold text-white`} style={{ fontSize: "20px" }}>
                {json0Data?.PrintHeadLabel}
              </p>
            </div>
            {/* header */}
            <div className="d-flex align-items-center pb-2 border-bottom  recordDetailPrint1">
              <div className="col-6">
                <h2 className="fw-bold detailPrint1L_font_16 pb-1">{json0Data?.CompanyFullName}</h2>
                <p className="lhDetailPrint1 pb-1">{json0Data?.CompanyAddress}</p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.CompanyAddress2}</p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.CompanyCity}-{json0Data?.CompanyPinCode},{" "}
                  {json0Data?.CompanyState}({json0Data?.CompanyCountry})
                </p>
                <p className="lhDetailPrint1 pb-1">T {json0Data?.CompanyTellNo}</p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.CompanyEmail} | {json0Data?.CompanyWebsite}
                </p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.Company_VAT_GST_No} |{" "}
                  {json0Data?.Company_CST_STATE}-
                  {json0Data?.Company_CST_STATE_No} | PAN-{json0Data?.Pannumber}
                </p>
              </div>
              <div className="col-6">
                {isImageWorking && (json0Data?.PrintLogo !== "" &&
                  <img src={json0Data?.PrintLogo} alt=""
                    className='w-25 h-auto ms-auto d-block object-fit-contain'
                    onError={handleImageErrors} height={120} width={150} />)}
              </div>
            </div>
            {/* address */}
            <div className="d-flex border-start border-end  border-bottom mb-1 recordDetailPrint1">
              <div className="col-4 border-end  p-1">
                <p className="lhDetailPrint1 pb-1">{json0Data?.lblBillTo}</p>
                <p className="lhDetailPrint1 fw-bold detailPrint1L_font_14 pb-1">
                  {json0Data?.customerfirmname}
                </p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.customerAddress2}</p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.customerAddress1}</p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.customerAddress3}</p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.customercity}
                  {json0Data?.customerpincode}
                </p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.customeremail1}</p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.vat_cst_pan}</p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.Cust_CST_STATE}-{json0Data?.Cust_CST_STATE_No}
                </p>
              </div>
              <div className="col-4 border-end  p-1">
                <p className="lhDetailPrint1 pb-1">Ship To,</p>
                <p className="lhDetailPrint1 fw-bold detailPrint1L_font_14 pb-1">
                  {json0Data?.customerfirmname}
                </p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.CustName}</p>
                <p className="lhDetailPrint1 pb-1">{json0Data?.customerstreet}</p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.customercity} {json0Data?.State}
                </p>
                <p className="lhDetailPrint1 pb-1">
                  {json0Data?.CompanyCountry}-{json0Data?.PinCode}
                </p>
                <p className="lhDetailPrint1 pb-1">
                  Mobile No : {json0Data?.customermobileno}
                </p>

              </div>
              <div className="col-4 p-1 ps-2">
                <div className="d-flex pb-1 pt-1">
                  <p className="fw-bold col-2 me-2">BILL NO </p>
                  <p className="col-10">{json0Data?.InvoiceNo}</p>
                </div>
                <div className="d-flex pb-1">
                  <p className="fw-bold col-2 me-2">DATE </p>
                  <p className="col-10">{json0Data?.EntryDate}</p>
                </div>
                {json0Data?.HSN_No !== "" && (
                  <div className="d-flex pb-1">
                    <p className="fw-bold col-2 me-2">HSN </p>
                    <p className="col-10">{json0Data?.HSN_No}</p>
                  </div>
                )}
              </div>
            </div>
            {/* table header*/}
            <div className="d-flex w-100 border-top recordDetailPrint1 lightGrey detailPrint1L_font_11">
              <div className="srNoDetailprint11 border-end border-start border-bottom d-flex justify-content-center align-items-center flex-column">
                <p className="fw-bold">Sr </p>
              </div>
              <div className="designDetalPrint1 border-end  p-1 border-bottom d-flex justify-content-center align-items-center">
                <p className="fw-bold p-1">Design</p>
              </div>
              <div className={`diamondDetailPrint1l border-end`}>
                <div className="d-grid h-100">
                  <div className="d-flex justify-content-center border-bottom ">
                    <p className="fw-bold p-1">Diamond</p>
                  </div>
                  <div className="d-flex border-bottom ">
                    <p className="fw-bold col-3 d-flex align-items-center justify-content-center border-end ">
                      Code
                    </p>
                    <p className="fw-bold col-2 d-flex align-items-center justify-content-center border-end ">
                      Size
                    </p>
                    <p className="fw-bold col-1 d-flex align-items-center justify-content-center border-end ">
                      Pcs
                    </p>
                    <p className="fw-bold col-2 d-flex align-items-center justify-content-center border-end ">
                      Wt
                    </p>
                    <p className="fw-bold col-2 d-flex align-items-center justify-content-center border-end ">
                      Rate
                    </p>
                    <p className="fw-bold col-2 d-flex align-items-center justify-content-center text-center">
                      Amount
                    </p>
                  </div>
                </div>
              </div>
              <div className={`metalGoldDetailPrint1l border-end `}>
                <div className="d-grid h-100">
                  <div className="d-flex justify-content-center align-items-center border-bottom ">
                    <p className="fw-bold p-1">Metal </p>
                  </div>
                  <div className="d-flex border-bottom ">
                    <p className="fw-bold col-3 border-end  d-flex align-items-center justify-content-center">
                      Quality
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      *Wt
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      N+L
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      Rate
                    </p>
                    <p className="fw-bold col-3 d-flex align-items-center justify-content-center">
                      Amount
                    </p>
                  </div>
                </div>
              </div>
              <div className={`stoneDetailsPrint1l border-end `}>
                <div className="d-grid h-100">
                  <div className="d-flex justify-content-center border-bottom ">
                    <p className="fw-bold p-1">Stone</p>
                  </div>
                  <div className="d-flex border-bottom ">
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      Code
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      Size
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      Pcs
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      Wt
                    </p>
                    <p className="fw-bold col-2 border-end  d-flex align-items-center justify-content-center">
                      Rate
                    </p>
                    <p className="fw-bold col-2 d-flex align-items-center justify-content-center text-center">
                      Amount
                    </p>
                  </div>
                </div>
              </div>
              <div className={`otherAmountDetailPrint1l border-end  border-bottom d-flex align-items-center justify-content-center flex-column`}>
                <p className="fw-bold text-center d-flex align-items-center justify-content-center" style={{ wordBreak: "normal" }}>
                  Other Amount
                </p>
              </div>
              <div className="labourAmountDetailPrint1 border-end  border-bottom">
                <div className="d-grid h-100">
                  <div className="border-bottom  d-flex align-items-center justify-content-center">
                    <p className="text-center fw-bold">Labour</p>
                  </div>
                  <div className="d-flex">
                    <div className="col-5 border-end  d-flex align-items-center justify-content-center">
                      <p className="fw-bold ">Rate</p>
                    </div>
                    <div className="col-7 d-flex align-items-center justify-content-center">
                      <p className="fw-bold text-end ">Amount</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="totalAmountDetailPrint1 border-end border-bottom d-flex align-items-center justify-content-center flex-column">
                <p className="text-center fw-bold ">Total</p>
                <p className="text-center fw-bold ">Amount</p>
              </div>
            </div>
            {/* data */}
            {
              finalD?.resultArray?.map((e, i) => {

                // Calculate extra charges safely
                const secondaryMetals = e?.metal?.filter((m) => m?.IsPrimaryMetal === 0) || [];

                // decide: merge into one labour row, or show two separate rows
                const labourRows = (() => {
                  const rateA = e?.MaKingCharge_Unit;
                  const amountA = e?.MakingAmount;

                  const rows = [{ rate: rateA, amount: amountA || 0 }];

                  for (const metal of secondaryMetals) {
                    const rateB = metal?.SettingRate;
                    const amountB = metal?.SettingAmount || 0;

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
                  extraCharge / (json0Data?.CurrencyExchRate || 1);

                const mergedMetals = mergeMetals(e?.metal);
                const mergedFindings = mergeFindings(e?.finding);
                const mergedBySettingRate = mergedBySeetingRate(mergedFindings);
                const totalSetAmt = mergedFindings.reduce((sum, item) => {
                  return sum + (Number(item?.SettingAmount) || 0);
                }, 0);

                const { findings: finalFindings, metals: finalMetals } =
                  mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals);

                return (
                  <div key={i} className="recordDetailPrint1 detailPrint1L_font_11">
                    <div className="d-flex w-100">
                      <div className="srNoDetailprint11 border-end border-start border-bottom pt-1">
                        <p className="p-1 text-center paddingLeftDetailPrint1 paddingRightDetailPrint1">{NumberWithCommas(i + 1, 0)}</p>
                      </div>

                      <div className="designDetalPrint1 border-end  p-1 border-bottom paddingLeftDetailPrint1 paddingRightDetailPrint1">
                        <div className="d-flex">
                          <div>
                            <p>{e?.designno}</p>
                          </div>
                          <div className="col d-flex flex-column align-items-end">
                            <p>{e?.SrJobno}</p>
                            <p>{e?.MetalColor}</p>
                          </div>
                        </div>
                        <div>
                          {checkBox?.image && (
                            <img
                              src={e?.DesignImage}
                              alt=""
                              className="w-100 d-block"
                              onError={handleImageError}
                            />
                          )}
                        </div>
                        <div className={`pt-2`}>

                          {e?.CertificateNo !== "" && (
                            <p className="text-center">Certification no. - {e?.CertificateNo}</p>
                          )}
                          {e?.HUID !== "" && (
                            <p className="text-center">HUID - {e?.HUID}</p>
                          )}
                          <p className="text-center fw-bold">PO: {e?.PO}</p>
                          {e?.lineid !== "" && (
                            <p className="text-center">
                              {e?.lineid}</p>
                          )}
                          <p className="text-center">
                            Tunch :{" "}
                            <span className="fw-bold">
                              {NumberWithCommas(e?.Tunch, 3)}
                            </span>
                          </p>

                          {
                            e?.CertificateNo !== '' && <p className="text-center">
                              Cert#{" "}
                              <span className="fw-bold">
                                {e?.CertificateNo}
                              </span>
                            </p>
                          }

                          <p className="text-center">
                            Gross Wt:{" "}
                            <span className="fw-bold">
                              {fixedValues(e?.grosswt, 3)}
                            </span>
                          </p>
                          {e?.Size !== "" && e?.Size !== "-" && (
                            <p className="text-center">Size: {e?.Size}</p>
                          )}
                        </div>
                      </div>

                      <div className={`diamondDetailPrint1l border-end position-relative pt-1 paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                        <div className="h-100 paddingBottomTotalDetailPrint1">
                          {e?.diamonds.length > 0 &&
                            e?.diamonds.map((ele, ind) => {
                              return (
                                <div
                                  className={`d-flex justify-content-between `}
                                  key={ind}
                                >
                                  <p className="col-3 paddingRightDetailPrint1 text-break">
                                    {ele?.MaterialTypeName !== "" && ele?.MaterialTypeName} {ele?.ShapeName} {ele?.QualityName}{" "}
                                    {ele?.Colorname}
                                  </p>
                                  <p className="col-2 text-center  paddingRightDetailPrint1 text-break">
                                    {ele?.SizeName}
                                  </p>
                                  <p className="col-1 text-end paddingRightDetailPrint1">
                                    {NumberWithCommas(ele?.Pcs, 0)}
                                  </p>
                                  <p className="col-2 text-end paddingRightDetailPrint1">
                                    {fixedValues(ele?.Wt, 3)}
                                  </p>
                                  <p className="col-2 text-end paddingRightDetailPrint1">
                                    {NumberWithCommas(ele?.Rate, 2)}
                                  </p>
                                  <p
                                    className={`col-2 text-end fw-bold`}
                                  >
                                    {NumberWithCommas(ele?.Amount / json0Data?.CurrencyExchRate, 2)}
                                  </p>
                                </div>
                              );
                            })}
                          <div className="d-flex border-bottom position-absolute bottom-0 w-100  border-top totalMinHeightDetailPrint1 lightGrey start-0">
                            <p className="col-2 paddingRightDetailPrint1 "></p>
                            <p className="col-2 paddingRightDetailPrint1 "></p>
                            <p className="col-2 paddingRightDetailPrint1 text-end fw-bold d-flex align-items-center justify-content-end">
                              {e?.totals?.diamonds?.Pcs !== 0 && NumberWithCommas(e?.totals?.diamonds?.Pcs, 0)}
                            </p>
                            <p className="col-2 paddingRightDetailPrint1 text-end fw-bold d-flex align-items-center justify-content-end">
                              {e?.totals?.diamonds?.Wt !== 0 &&
                                fixedValues(e?.totals?.diamonds?.Wt, 3)}
                            </p>
                            <p className="col-2 paddingRightDetailPrint1 text-end fw-bold d-flex align-items-center justify-content-end"></p>
                            <p className="col-2  text-end fw-bold d-flex align-items-center justify-content-end  paddingRightDetailPrint1l">
                              {e?.totals?.diamonds?.Amount !== 0 &&
                                NumberWithCommas(e?.totals?.diamonds?.Amount / json0Data?.CurrencyExchRate, 2)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className={`metalGoldDetailPrint1l border-end position-relative pt-1 paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                        <div className="h-100 paddingBottomTotalDetailPrint1">
                          {finalMetals.length > 0 &&
                            finalMetals.map((ele, ind) => {
                              return (
                                <div className={`d-flex`} key={ind}>
                                  <p className="col-3  paddingRightDetailPrint1 text-break">
                                    {ele?.ShapeName + " " + ele?.QualityName}
                                  </p>
                                  <p className="col-2  text-end paddingRightDetailPrint1 text-break">
                                    {
                                      ele?.IsPrimaryMetal == 1
                                        ? (
                                          ind === 0
                                            ? NumberWithCommas(
                                              e?.NetWt + (e?.totals?.diamonds?.Wt / 5),
                                              3
                                            )
                                            : NumberWithCommas(ele?.Weight, 3)
                                        )
                                        : ""
                                    }
                                  </p>
                                  <p className="col-2  text-end paddingRightDetailPrint1">
                                    {NumberWithCommas(ele?.Weight, 3)}
                                  </p>
                                  <p className="col-2  text-end paddingRightDetailPrint1" style={{ width: "18%" }}>
                                    {ele?.Rate?.toFixed(2)}
                                  </p>
                                  <p className={`col-3 text-end ${ind > 0 && "fw-bold"}`}>
                                    {(ele?.Amount / json0Data?.CurrencyExchRate)?.toFixed(2)}
                                  </p>
                                </div>
                              );
                            })}

                          {finalFindings?.length > 0 &&
                            finalFindings?.map((data, ind) => {
                              return (
                                <div className={`d-flex`} key={ind}>
                                  <p className="col-3  paddingRightDetailPrint1 text-break">
                                    {e?.GroupJob !== '' ? "FINDING ACCESSORIES" : data?.FindingTypename + " " + data?.QualityName}
                                  </p>
                                  <p className="col-2  text-end paddingRightDetailPrint1 text-break">

                                  </p>
                                  <p className="col-2  text-end paddingRightDetailPrint1">
                                    {data?.Wt?.toFixed(3)}
                                  </p>
                                  <p className="col-2  text-end paddingRightDetailPrint1" style={{ width: "18%" }}>
                                    {e?.GroupJob !== ''
                                      ? e?.metal
                                        ?.filter((m) => m?.IsPrimaryMetal === 1)[0]
                                        ?.Rate?.toFixed(2)
                                      : data?.Rate?.toFixed(2)
                                    }
                                  </p>
                                  <p className={`col-3 text-end  `}>
                                    {e?.GroupJob !== ''
                                      ? (e?.metal
                                        ?.filter((m) => m?.IsPrimaryMetal === 1)[0]
                                        ?.((data?.Rate * (parseFloat(data?.Wt)) / json0Data?.CurrencyExchRate) || 0))?.toFixed(2)
                                      : (data?.Amount / json0Data?.CurrencyExchRate)?.toFixed(2)
                                    }
                                  </p>
                                </div>
                              );
                            })}
                          {e?.JobRemark !== "" && <div className={``}>
                            <p className="fw-bold">
                              REMARK:
                            </p>
                            <p className="fw-bold">
                              {e?.JobRemark}
                            </p>
                          </div>}
                          <div className="d-flex position-absolute bottom-0 w-100 totalMinHeightDetailPrint1 border-top border-bottom lightGrey start-0">
                            <p className="col-3  paddingRightDetailPrint1"></p>
                            <p className="col-2 text-end fw-bold d-flex justify-content-end align-items-center paddingRightDetailPrint1">
                              {e?.totals?.metal?.Wt !== 0 && fixedValues(e?.NetWt + (e?.totals?.diamonds?.Wt / 5), 3)}
                            </p>
                            <p className="col-2 text-end fw-bold d-flex justify-content-end align-items-center paddingRightDetailPrint1">
                              {fixedValues((e?.totals?.metal?.Weight + e?.totals?.finding?.Wt), 3)}
                            </p>
                            <p className="col-2 text-end paddingRightDetailPrint1"></p>
                            <p className="col-3 text-end fw-bold d-flex justify-content-end align-items-center  paddingRightDetailPrint1 ">
                              {e?.totals?.metal?.Amount !== 0 &&
                                NumberWithCommas(
                                  (e?.totals?.metal?.Amount + e?.totals?.finding?.Amount) /
                                  json0Data?.CurrencyExchRate
                                  , 2)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className={`stoneDetailsPrint1l border-end position-relative pt-1 paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                        <div className="h-100 paddingBottomTotalDetailPrint1">
                          {e?.colorstone.length > 0 &&
                            e?.colorstone.map((ele, ind) => {
                              return (
                                <div className={`d-flex`} key={ind}>
                                  <p className="col-3 paddingRightDetailPrint1 text-break">
                                    {ele?.ShapeName} {ele?.QualityName}{" "}
                                    {ele?.Colorname}
                                  </p>
                                  <p className="col-2 text-center  paddingRightDetailPrint1 text-break">
                                    {ele?.SizeName}
                                  </p>
                                  <p className="col-1 text-end paddingRightDetailPrint1">
                                    {NumberWithCommas(ele?.Pcs, 0)}
                                  </p>
                                  <p className="col-2 text-end paddingRightDetailPrint1">
                                    {fixedValues(ele?.Wt, 3)}
                                  </p>
                                  <p className="col-2 text-end paddingRightDetailPrint1">
                                    {NumberWithCommas(ele?.Rate, 2)}
                                  </p>
                                  <p
                                    className={`col-2 text-end fw-bold paddingRightDetailPrint1`}
                                  >
                                    {NumberWithCommas(ele?.Amount / json0Data?.CurrencyExchRate, 2)}
                                  </p>
                                </div>
                              );
                            })}
                          <div className="d-flex border-bottom position-absolute bottom-0 w-100 border-top totalMinHeightDetailPrint1 lightGrey paddingRightDetailPrint1 paddingLeftDetailPrint1 start-0">
                            <p className=" col-2 paddingRightDetailPrint1"></p>
                            <p className=" col-2 paddingRightDetailPrint1"></p>
                            <p className=" col-2 paddingRightDetailPrint1 text-end fw-bold d-flex align-items-center justify-content-end">
                              {e?.totals?.colorstone?.Pcs !== 0 &&
                                e?.totals?.colorstone?.Pcs}
                            </p>
                            <p className=" col-2 text-end fw-bold d-flex align-items-center justify-content-end paddingRightDetailPrint1">
                              {e?.totals?.colorstone?.Wt !== 0 &&
                                fixedValues(e?.totals?.colorstone?.Wt, 3)}
                            </p>
                            <p className=" col-2 text-end paddingRightDetailPrint1"></p>
                            <p className=" col-2 text-end fw-bold d-flex align-items-center justify-content-end paddingLeftDetailPrint1  ">
                              {e?.totals?.colorstone?.Amount !== 0 &&
                                NumberWithCommas(
                                  e?.totals?.colorstone?.Amount / json0Data?.CurrencyExchRate,
                                  2
                                )}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className={`otherAmountDetailPrint1l border-end position-relative pt-1 paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                        <div className="paddingBottomTotalDetailPrint1">
                          <div>
                            {(e?.OtherCharges + e?.MiscAmount + e?.TotalDiamondHandling) !== 0 && <div
                              className="d-flex justify-content-between"
                              style={{ fontSize: "10.5px" }}
                            >
                              <p className="paddingRightDetailPrint1"></p>
                              <p className="">{NumberWithCommas(e?.OtherCharges + e?.MiscAmount + e?.TotalDiamondHandling, 2)}</p>
                            </div>}
                          </div>
                        </div>
                        <div className="position-absolute bottom-0 w-100 border-top border-bottom  totalMinHeightDetailPrint1 lightGrey d-flex align-items-center justify-content-end paddingRightDetailPrint1 start-0">
                          <p className="text-end fw-bold  ">
                            {(e?.totalOther !== 0 && NumberWithCommas((e?.OtherCharges + e?.MiscAmount) / json0Data?.CurrencyExchRate, 2))}
                          </p>
                        </div>
                      </div>

                      <div className="labourAmountDetailPrint1 border-end  position-relative pt-1 paddingLeftDetailPrint1 paddingRightDetailPrint1">
                        <div className="d-grid h-100 paddingBottomTotalDetailPrint1">
                          <div className="d-flex ">
                            <div className="col-5 ">
                              <p className="text-center">
                                {e?.MaKingCharge_Unit !== 0 &&
                                  NumberWithCommas(e?.MaKingCharge_Unit, 2)}
                                <p className="text-center">
                                  {mergedMetals?.map((val, ind) => (
                                    <div key={ind}> </div>
                                  ))}

                                  {mergedBySettingRate?.map((val, ind) => (
                                    <div key={ind}>
                                      <div>{val?.SettingRate ? val?.SettingRate?.toFixed(2) : ""}</div>
                                    </div>
                                  ))}
                                </p>
                              </p>
                            </div>
                            <div className="col-7">
                              <p className="text-end text-end">
                                {e?.MakingAmount +
                                  e?.TotalCsSetcost +
                                  e?.TotalDiaSetcost !==
                                  0 &&
                                  NumberWithCommas(
                                    e?.MakingAmount +
                                    e?.TotalCsSetcost +
                                    e?.TotalDiaSetcost,
                                    2
                                  )}
                              </p>
                              <p className="text-end text-end">
                                {mergedMetals?.map((val, ind) => (
                                  <div key={ind}> </div>
                                ))}

                                {mergedBySettingRate?.map((val, ind) => (
                                  <div key={ind}>
                                    <div>{val?.SettingAmount ? val?.SettingAmount?.toFixed(2) : ""}</div>
                                  </div>
                                ))}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="position-absolute bottom-0 w-100 border-bottom  border-top totalMinHeightDetailPrint1 d-flex lightGrey d-flex align-items-center justify-content-end paddingRightDetailPrint1 start-0">
                          <div className="col-5">
                            <p className="text-end fw-bold">
                            </p>
                          </div>
                          <div className="col-7">
                            <p className="text-end fw-bold  ">
                              {e?.MakingAmount + totalSetAmt +
                                e?.TotalCsSetcost +
                                e?.TotalDiaSetcost !==
                                0 &&
                                NumberWithCommas(
                                  e?.MakingAmount + totalSetAmt +
                                  e?.TotalCsSetcost +
                                  e?.TotalDiaSetcost,
                                  2
                                )}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="totalAmountDetailPrint1 border-end  position-relative pt-1 paddingLeftDetailPrint1 paddingRightDetailPrint1">
                        <div className="d-grid h-100 paddingBottomTotalDetailPrint1">
                          <div>
                            <p className="text-end fw-bold">
                              {e?.UnitCost !== 0 &&
                                NumberWithCommas(e?.UnitCost / json0Data?.CurrencyExchRate, 2)}
                            </p>
                          </div>
                        </div>
                        <div className="position-absolute bottom-0 w-100 border-top border-bottom  totalMinHeightDetailPrint1 lightGrey d-flex align-items-center justify-content-end start-0">
                          <p className="text-end fw-bold  paddingRightDetailPrint1 paddingRightDetailPrint1">
                            {e?.UnitCost !== 0 &&
                              NumberWithCommas(e?.UnitCost / json0Data?.CurrencyExchRate, 2)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {e?.Discount !== 0 &&
                      <div className="d-flex w-100">
                        <div className="srNoDetailprint11 border-end border-start  border-bottom">
                          <p className=" p-1"></p>
                        </div>
                        <div className="designDetalPrint1 border-end  p-1 border-bottom"></div>
                        <div className={`diamondDetailPrint1l border-end position-relative border-bottom lightGrey`}>
                          <div className="d-grid"></div>
                        </div>
                        <div className={`metalGoldDetailPrint1l border-end position-relative border-bottom lightGrey`}></div>
                        <div className={`stoneDetailsPrint1l border-end position-relative border-bottom pt-1 lightGrey`}>
                          <div className="d-grid">
                            {e?.Discount !== 0 && (
                              <p className="p-1 text-end fw-bold paddingLeftDetailPrint1 paddingRightDetailPrint1">
                                Discount{" "}
                                {e?.Discount !== 0 && NumberWithCommas(e?.Discount, 2)} % @Total Amount
                              </p>
                            )}
                          </div>
                        </div>
                        <div className={`otherAmountDetailPrint1l border-end border-bottom lightGrey`}>
                          <p className="d-flex align-items-center justify-content-end"></p>
                        </div>
                        <div className="labourAmountDetailPrint1 border-end lightGrey border-bottom pt-1">
                          <div className="d-grid h-100">
                            <div className="d-flex">
                              <div className="col-5">
                                <p className=" p-1 text-end"></p>
                              </div>
                              <div className="col-7 fw-bold">
                                <p className=" text-end">
                                  {e?.DiscountAmt !== 0 &&
                                    NumberWithCommas(e?.DiscountAmt / json0Data?.CurrencyExchRate, 2)}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="totalAmountDetailPrint1 border-end border-bottom d-flex align-tems-center justify-content-end lightGrey">
                          <p className="d-flex align-items-center">
                            <span
                              dangerouslySetInnerHTML={{
                                __html: json0Data?.Currencysymbol,
                              }}
                            ></span>
                            <span className="fw-bold">
                              {e?.TotalAmount !== 0 &&
                                NumberWithCommas(e?.TotalAmount / json0Data?.CurrencyExchRate, 2)}
                            </span>
                          </p>
                        </div>
                      </div>
                    }
                  </div>
                );
              })
            }
            {/* cgst */}
            <div className="d-flex w-100 border-bottom border-start recordDetailPrint1 detailPrint1L_font_11">
              <div className="cgstDetailPrint1 text-end border-end paddingLeftDetailPrint1 paddingRightDetailPrint1 py-1">
                {total?.discountTotalAmount !== 0 && (<p className="">Total Discount</p>)}
                {json0Data?.Privilege_discount !== 0 && (
                  <p className="">Privilege Card Discount</p>
                )}
                {taxes?.length > 0 &&
                  taxes?.map((e, i) => {
                    return (
                      <p key={i} className="">
                        {e?.name} @ {e?.per}
                      </p>
                    );
                  })}
                <p className="">{json0Data?.AddLess < 0 ? "Less" : "Add"}</p>
              </div>
              <div className="cgstTotalDetailPrint1 text-end border-end paddingLeftDetailPrint1 paddingRightDetailPrint1 py-1">
                {total?.discountTotalAmount !== 0 && (<p>{(total?.discountTotalAmount / json0Data?.CurrencyExchRate).toFixed(2)}</p>)}
                {json0Data?.Privilege_discount !== 0 && (
                  <p>- {json0Data?.Privilege_discount}</p>
                )}
                {taxes.length > 0 &&
                  taxes.map((e, i) => {
                    return <p key={i}>{NumberWithCommas(e?.amount / json0Data?.CurrencyExchRate, 2)}</p>;
                  })}
                <p>{json0Data?.AddLess / json0Data?.CurrencyExchRate?.toFixed(2)}</p>
              </div>
            </div>
            {/* total */}
            <div className="d-flex w-100 recordDetailPrint1 lightGrey detailPrint1L_font_11">
              <div className="designDetalPrint1Total border-end  border-bottom border-start d-table">
                <p className="fw-bold text-center d-table-cell align-middle">
                  Total
                </p>
              </div>
              <div className={`diamondDetailPrint1l border-end position-relative border-bottom d-flex flex-column justify-content-center paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                <div className="d-flex">
                  <div className=" col-2">
                    <p className=""></p>
                  </div>
                  <div className=" col-2">
                    <p className=""></p>
                  </div>
                  <div className=" col-2 text-end fw-bold">
                    <p className="">{NumberWithCommas(finalD?.mainTotal?.diamonds?.Pcs, 0)}</p>
                  </div>
                  <div className=" col-2 text-end">
                    <p className="fw-bold">
                      {NumberWithCommas(finalD?.mainTotal?.diamonds?.Wt, 3)}
                    </p>
                  </div>
                  <div className=" col-2 text-end">
                    <p className=""></p>
                  </div>
                  <div className=" col-2 text-end">
                    <p className="fw-bold">
                      {NumberWithCommas(finalD?.mainTotal?.diamonds?.Amount / json0Data?.CurrencyExchRate, 2)}
                    </p>
                  </div>
                </div>
              </div>
              <div className={`metalTotalDetailPrint1l border-end position-relative border-bottom d-flex flex-column justify-content-center`}>
                <div className="d-flex">
                  <div className="col-3 paddingRightDetailPrint1">
                    <p className=""></p>
                  </div>
                  <div className="col-2 text-end paddingRightDetailPrint1">
                    <p className="fw-bold">{NumberWithCommas(finalD?.mainTotal?.netwt + (finalD?.mainTotal?.diamonds?.Wt / 5), 3)}</p>
                  </div>
                  <div className="col-2 text-end paddingRightDetailPrint1">
                    <p className="fw-bold">
                      {NumberWithCommas(finalD?.mainTotal?.metal?.Weight + finalD?.mainTotal?.finding?.Wt, 3)}
                    </p>
                  </div>
                  <div className="col-2 text-end paddingRightDetailPrint1">
                    <p className=""></p>
                  </div>
                  <div className="col-3 text-end paddingRightDetailPrint1">

                    {console.log("TCL: finalD", finalD)}
                    <p className="fw-bold">
                      {NumberWithCommas((finalD?.mainTotal?.metal?.Amount + (finalD?.mainTotal?.finding?.Amount)) / json0Data?.CurrencyExchRate, 2)}
                    </p>
                  </div>
                </div>
              </div>
              <div className={`stoneDetailsPrint1l border-end position-relative border-bottom d-flex flex-column justify-content-center paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                <div className="d-flex">
                  <div className="col-2 paddingRightDetailPrint1">
                    <p className=""></p>
                  </div>
                  <div className="col-2 paddingRightDetailPrint1">
                    <p className=""></p>
                  </div>
                  <div className="col-2 text-end d-flex justify-content-end align-items-center h-100  paddingRightDetailPrint1">
                    <p className="fw-bold">
                      {NumberWithCommas(total?.colorStonePcs, 0)}
                    </p>
                  </div>
                  <div className="col-2 text-end d-flex justify-content-end align-items-center h-100  paddingRightDetailPrint1">
                    <p className="fw-bold">
                      {fixedValues(total?.colorStoneWt, 3)}
                    </p>
                  </div>
                  <div className="col-2 text-end d-flex justify-content-end align-items-center h-100  paddingRightDetailPrint1">
                    <p className="fw-bold"></p>
                  </div>
                  <div className="col-2 text-end d-flex justify-content-end align-items-center h-100 ">
                    <p className="fw-bold">
                      {NumberWithCommas(total?.colorStoneAmount / json0Data?.CurrencyExchRate, 2)}
                    </p>
                  </div>
                </div>
              </div>
              <div className={`otherAmountDetailPrint1l border-end border-bottom d-table paddingLeftDetailPrint1 paddingRightDetailPrint1`}>
                <p className="py-1 d-flex align-items-center justify-content-end d-table-cell align-middle fw-bold" >
                  <span>{NumberWithCommas(finalD?.mainTotal?.miscChargesTotals / json0Data?.CurrencyExchRate, 2)}</span>
                </p>
              </div>
              <div className="labourAmountDetailPrint1 border-end  border-bottom paddingLeftDetailPrint1 paddingRightDetailPrint1">
                <div className="d-grid h-100">
                  <div className="d-flex justify-content-end">
                    <div className="d-table">
                      <p className="d-table-cell align-middle text-end h-100 text-end fw-bold">
                        {NumberWithCommas((total?.labourAmount + finalD?.mainTotal?.finding?.SettingAmount) / json0Data?.CurrencyExchRate, 2)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="totalAmountDetailPrint1 border-end  border-bottom paddingLeftDetailPrint1 paddingRightDetailPrint1">
                <p className="d-flex justify-content-end align-items-center h-100 text-end fw-bold">
                  {(NumberWithCommas(total?.withDiscountTaxAmount / json0Data?.CurrencyExchRate, 2))}
                </p>
              </div>
            </div>
            {/* summary */}
            <div className="SpBrders PgeBrakInsid">
              <div className="d-flex w-100 pt-1 recordDetailPrint1 detailPrint1L_font_11">
                <div className="col-4 pe-1">
                  <p className="border-start fw-bold text-center border-bottom w-100 border-end border-top lightGrey">
                    SUMMARY
                  </p>
                  <div className="d-flex border-end">
                    <div className="border-start col-6 border-end position-relative summaryPadBotDetailPrint1 d-flex flex-column">
                      {
                        MetalData?.map((e, i) => {
                          return <div className="d-flex justify-content-between" key={i}>
                            <p className="fw-bold px-1">FINE {e?.ShapeName}</p>
                            <p className="px-1"> {fixedValues(e?.TotalPureWt, 3)} gm </p>
                          </div>
                        })
                      }

                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">GROSS WT</p>
                        <p className="px-1 pt-1">
                          {" "}
                          {fixedValues(summary?.grossWt, 3)} gm
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">*(G+D) WT</p>
                        <p className="px-1 pt-1">
                          {NumberWithCommas(finalD?.mainTotal?.netwt + (finalD?.mainTotal?.diamonds?.Wt / 5), 3)} gm
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">NET WT</p>
                        <p className="px-1 pt-1"> {fixedValues(finalD?.mainTotal?.metal?.Weight + finalD?.mainTotal?.finding?.Wt, 3)} gm</p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">DIAMOND WT</p>
                        <p className="px-1 pt-1">
                          {NumberWithCommas(finalD?.mainTotal?.diamonds?.Pcs, 0)} / {NumberWithCommas(finalD?.mainTotal?.diamonds?.Wt, 3)} cts
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">STONE WT</p>
                        <p className="px-1 pt-1">
                          {" "}
                          {NumberWithCommas(summary?.stonePcs, 0)} /{" "}
                          {fixedValues(summary?.stoneWt, 3)} cts
                        </p>
                      </div>
                      {json0Data?.Privilege_discount !== 0 && (
                        <div className="d-flex justify-content-between">
                          <p className="fw-bold px-1 pt-1">Privilege Discount</p>
                          <p className="px-1 pt-1">- {json0Data?.Privilege_discount}</p>
                        </div>
                      )}
                      <div className="d-flex justify-content-between border-top  position-absolute w-100 border-bottom bottom-0 totalLineDetailPrint1 lightGrey">
                        <p className="fw-bold px-1 pt-1"> </p>
                        <p className="px-1 pt-1"> </p>
                      </div>
                    </div>
                    <div className="col-6 position-relative summaryPadBotDetailPrint1  d-flex flex-column">
                      {MetalData?.map((e, i) => {
                        return (
                          <div key={i} className="d-flex justify-content-between">
                            <p className="fw-bold px-1">{e?.ShapeName}</p>
                            <p className="px-1">
                              {" "}
                              {NumberWithCommas(e?.TotalAmount / json0Data?.CurrencyExchRate, 2)}
                            </p>
                          </div>
                        )
                      })}
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">DIAMOND</p>
                        <p className="px-1 pt-1">
                          {" "}
                          {NumberWithCommas(finalD?.mainTotal?.diamonds?.Amount, 2)}
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">CST</p>
                        <p className="px-1 pt-1">
                          {NumberWithCommas(finalD?.mainTotal?.colorstone?.Amount, 2)}
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">MAKING</p>
                        <p className="px-1 pt-1">
                          {NumberWithCommas(total?.labourAmount, 2)}
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">OTHER</p>
                        <p className="px-1 pt-1">
                          {NumberWithCommas(finalD?.mainTotal?.miscChargesTotals, 2)}
                        </p>
                      </div>
                      <div className="d-flex justify-content-between">
                        <p className="fw-bold px-1 pt-1">{json0Data?.AddLess < 0 ? "Less" : "Add"}</p>
                        <p className="px-1 pt-1">
                          {NumberWithCommas(summary?.addLess, 2)}
                        </p>
                      </div>
                      <div className="d-flex justify-content-between border-top  position-absolute w-100 border-bottom  bottom-0 totalLineDetailPrint1 lightGrey">
                        <p className="fw-bold p-1">TOTAL</p>
                        <p className="px-1 p-1">
                          {NumberWithCommas(total?.withDiscountTaxAmount / json0Data?.CurrencyExchRate, 2)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                {/* summaryPadBotDetailPrint1 */}
                <div className="col-2 pe-1">
                  <div className={`border-end border-start border-top`}>
                    <p className="fw-bold text-center border-bottom  w-100 lightGrey">
                      Diamond Detail
                    </p>
                    <div className="d-flex flex-column justify-content-start h-100">
                      {diamondDetails?.map((e, i) => {
                        return e?.Wt !== undefined && <React.Fragment key={i}>
                          <div className={`d-flex justify-content-between px-1 pb-1 align-items-center ${i === 0 && "pt-1"}`}>
                            <p className="fw-bold">{e?.ShapeName === "OTHER" ? e?.ShapeName : <>{e?.ShapeName} {e?.QualityName} {e?.Colorname}</>}</p>
                            <p>
                              {NumberWithCommas(e?.Pcs, 0)}/{NumberWithCommas(e?.Wt, 3)} Cts
                            </p>
                          </div>
                        </React.Fragment>
                      })}
                    </div>

                    <div className="d-flex justify-content-between border-top  w-100 border-bottom totalLineDetailPrint1 lightGrey">
                      <p className="fw-bold p-1"></p>
                      <p className="p-1"></p>
                    </div>
                  </div>
                </div>
                <div className="col-2 pe-1">
                  <div className="border-bottom  border-top">
                    <p className="fw-bold text-center border-start border-end border-bottom  w-100 border-start lightGrey">
                      OTHER DETAILS
                    </p>
                    <div className="d-flex border-start border-end ">
                      <div className="col-6">
                        <p className="fw-bold p-1">RATE IN 24KT</p>
                      </div>
                      <div className="col-6">
                        <p className="text-end p-1">
                          {NumberWithCommas(json0Data?.MetalRate24K, 2)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="col-2 pe-1">
                  {json0Data?.PrintRemark !== "" && (
                    <div className="border  border-top">
                      <p className="fw-bold text-center border-start border-bottom  w-100 border-start lightGrey">
                        REMARK
                      </p>
                      <p
                        dangerouslySetInnerHTML={{ __html: json0Data?.PrintRemark }}
                        className="pb-3 pt-1 ps-1 pe-1"
                      ></p>
                    </div>
                  )}
                </div>
                <div className="col-2">
                  <div className="d-flex  border-start border-end border-bottom createdByDetailPrint1 border-top">
                    <div className="col-6 border-end  d-flex align-items-end justify-content-center">
                      <i> Created By</i>
                    </div>
                    <div className="col-6 d-flex align-items-end justify-content-center">
                      <i> Checked By</i>
                    </div>
                  </div>
                </div>
              </div>
              {/* Terms Description */}
              {json0Data?.SalesRepPolicyTermsDescription !== '' && (
                <div className="w-100 px-1 mt-1 mb-1 d-flex">
                  <p className="fw-bold">TERMS INCLUDED:&nbsp;</p>
                  <div
                    dangerouslySetInnerHTML={{
                      __html: json0Data?.SalesRepPolicyTermsDescription,
                    }}
                    className=""
                  />
                </div>
              )}
            </div>
            <div className="fs_dp4 text-secondary pt-3 detailPrint1L_font_12">
              ** THIS IS A COMPUTER GENERATED INVOICE AND KINDLY NOTIFY US
              IMMEDIATELY IN CASE YOU FIND ANY DISCREPANCY IN THE DETAILS OF
              TRANSACTIONS
            </div>

            {/* ===== Hidden Excel export table (not visible, not printed) ===== */}
            <div className="d-none">
              <ReactHTMLTableToExcel
                id="detailprint1l-xls-button"
                className="d-none"
                table="detailprint1l-table-to-xls"
                filename={`DetailPrint1L_${json0Data?.InvoiceNo}_${Date.now()}`}
                sheet="tablexls"
                buttonText="Download as XLS"
              />
              {renderExcelTable()}
            </div>
          </div>{" "}
        </div>
      ) : (
        <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
          {msg}
        </p>
      )}
    </>
  );
};

export default DetailPrint1L;