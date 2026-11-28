// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=SlMvMTYyLzIwLTI1&evn=c2FsZQ==&pnm=UGFja2luZyBMaXN0IDE=&up=aHR0cDovL3plbi9qby9hcGktbGliL0FwcC9TYWxlQmlsbF9Kc29u&ctv=NzE=&ifid=PackingList1&pid=undefined

import React, { useEffect, useState } from "react";
import "../../assets/css/prints/miscPrint1.css";
import {
  apiCall,
  checkMsg,
  fixedValues,
  handleImageError,
  handlePrint,
  isObjectEmpty,
  NumberWithCommas,
  otherAmountDetail,
  taxGenrator,
  mergeMetals,
  mergeFindings, mergeFindingsIntoPrimaryMetal
} from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import style from "../../assets/css/prints/packingList1S.module.css";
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

const PackingList1S = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
  const [loader, setLoader] = useState(true);
  const [msg, setMsg] = useState("");
  const [json0Data, setJson0Data] = useState({});
  const [data, setData] = useState([]);
  const [total, setTotal] = useState({
    diamondTotal: {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    },
    metalTotal: {
      grossWt: 0,
      Pcs: 0,
      Weight: 0,
      Amount: 0,
      NetWt: 0,
    },
    findingTotal: {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    },
    Misc: {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    },
    otherAmount: 0,
    MakingAmount: 0,
    DiscountAmt: 0,
    TotalAmount: 0,
    amountAfterDiscount: 0,
    netWtLoss: 0,
    metalAmount: 0,
    clrStoneSettignAmount: 0,
    DiaSettignAmount: 0,
  });
  const [isImageWorking, setIsImageWorking] = useState(true);
  const handleImageErrors = () => {
    setIsImageWorking(false);
  };
  const [taxes, setTaxes] = useState([]);

  const [diaQlty, setDiaQlty] = useState(false);
  const checkDiaQlty = () => {
    if (diaQlty) {
      setDiaQlty(false);
    } else {
      setDiaQlty(true);
    }
  };

  const [misc, setMisc] = useState(true);
  const checkMisc = () => {
    setMisc(prevState => !prevState);
  };

  // ---- Excel export trigger ----
  const handleExcelExport = () => {
    const btn = document.getElementById("packinglist1s-xls-button");
    if (btn) btn.click();
  };

  const loadData = (data) => {

    let address = data?.BillPrint_Json[0]?.Printlable?.split("\r\n");
    data.BillPrint_Json[0].address = address;

    let exchangerate = data?.BillPrint_Json[0]?.CurrencyExchRate;
    setJson0Data(data?.BillPrint_Json[0]);
    let newArr = [];
    let metalArr = [];
    let diamondTotal = {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    };
    let findingTotal = {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    };
    let metalTotal = {
      grossWt: 0,
      Pcs: 0,
      Amount: 0,
      Weight: 0,
      NetWt: 0,
    };
    let colorStone = {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    };
    let Misc = {
      Wt: 0,
      Pcs: 0,
      Amount: 0,
    };
    let otherAmount = 0;
    let MakingAmount = 0;
    let DiscountAmt = 0;
    let TotalAmount = 0;
    let netWtLosss = 0;
    let metalAmounts = 0;
    let clrStoneSettignAmount = 0;
    let DiaSettignAmount = 0;
    data?.BillPrint_Json1.forEach((e, i) => {
      let discountElements = [];
      if (e?.IsCriteriabasedAmount === 1) {
        if (e?.IsDiamondAmount === 1) {
          discountElements?.push({ label: "Diamond" });
        }
        if (e?.IsStoneAmount === 1) {
          discountElements?.push({ label: "Stone" });
        }
        if (e?.IsMetalAmount === 1) {
          discountElements?.push({ label: "Metal" });
        }
        if (e?.IsLabourAmount === 1) {
          discountElements?.push({ label: "Labour" });
        }
        if (e?.IsSolitaireAmount === 1) {
          discountElements?.push({ label: "Solitaire" });
        }
        if (e?.IsMiscAmount === 1) {
          discountElements?.push({ label: "Misc" });
        }
      }
      let otherTotals =
        e?.OtherCharges + e?.TotalDiamondHandling;
      otherAmount += e?.OtherCharges + e?.TotalDiamondHandling;
      let obj = { ...e };
      let object = {
        groupjob: e?.GroupJob,
        netwt: e?.NetWt,
        grosswt: e?.grosswt,
        rate: 0,
        amount: 0,
      };
      metalAmounts += e?.MetalAmount;
      let srJob = e?.SrJobno?.split("/");
      if (srJob?.length > 1) {
        srJob = srJob[1];
      } else {
        srJob = srJob[0];
      }
      obj.srJob = srJob;
      let otherTotal = [];
      let diamonds = [];
      let metals = [];
      let findings = [];
      let colors = [];
      let misc = [];
      let metalRate = 0;
      let metalAmount = 0;
      let otherCharge = otherAmountDetail(e?.OtherAmtDetail);
      let otherChargess = [];
      let rowWiseDiamondTotal = {
        Wt: 0,
        Pcs: 0,
        Amount: 0,
      };
      let rowWiseColorStoneTotal = {
        Wt: 0,
        Pcs: 0,
        Amount: 0,
      };
      let rowWiseMiscTotal = {
        Wt: 0,
        Pcs: 0,
        Amount: 0,
      };
      let rowWiseFindingTotal = {
        Wt: 0,
        Pcs: 0,
        Amount: 0,
      };
      let rowWiseMetalTotal = {
        grossWt: e?.grosswt,
        Weight: 0,
        NetWt: e?.NetWt,
        Amount: 0,
      };
      metalTotal.grossWt += e?.grosswt;
      metalTotal.NetWt += e?.NetWt;

      MakingAmount += e?.MakingAmount;
      DiscountAmt += e?.DiscountAmt;
      TotalAmount += e?.TotalAmount;
      let SettingAmount = 0;
      let netWtLoss = 0;
      let count = 0;
      let metalWt = 0;
      let otherMiscAmount = 0;
      data?.BillPrint_Json2.forEach((ele) => {
        if (ele?.StockBarcode === e?.SrJobno) {
          if (ele?.MasterManagement_DiamondStoneTypeid === 1) {
            diamondTotal.Wt += ele?.Wt;
            diamondTotal.Pcs += ele?.Pcs;
            diamondTotal.Amount += ele?.Amount;
            netWtLoss += ele?.Wt;
            DiaSettignAmount += ele?.SettingAmount;
            if (ele?.IsCenterStone === 1) {
              ele.MasterManagement_DiamondStoneTypeName = "CENTER STONE";
            }
            diamonds.push(ele);
            rowWiseDiamondTotal.Wt += ele?.Wt;
            rowWiseDiamondTotal.Pcs += ele?.Pcs;
            rowWiseDiamondTotal.Amount += ele?.Amount;
            SettingAmount += ele?.SettingAmount;
          } else if (ele?.MasterManagement_DiamondStoneTypeid === 2) {
            const groupingKey = `${ele?.ShapeName}-${ele?.QualityName}-${ele?.Colorname}-${ele?.Rate}`;
            let existingGroup = colors.find(item => item.groupKey === groupingKey);

            if (existingGroup) {
              existingGroup.Pcs += ele?.Pcs || 0;
              existingGroup.Wt += ele?.Wt || 0;
              existingGroup.Amount += ele?.Amount || 0;
              existingGroup.SettingAmount += ele?.SettingAmount || 0;
            } else {
              colors.push({
                groupKey: groupingKey,
                ShapeName: ele?.ShapeName,
                QualityName: ele?.QualityName,
                Colorname: ele?.Colorname,
                Rate: ele?.Rate,
                Pcs: ele?.Pcs || 0,
                Wt: ele?.Wt || 0,
                Amount: ele?.Amount || 0,
                SettingAmount: ele?.SettingAmount || 0,
              });
            }
            rowWiseColorStoneTotal.Wt += ele?.Wt;
            rowWiseColorStoneTotal.Pcs += ele?.Pcs;
            rowWiseColorStoneTotal.Amount += ele?.Amount;
            clrStoneSettignAmount += ele?.SettingAmount;
            colorStone.Wt += ele?.Wt;
            colorStone.Pcs += ele?.Pcs;
            colorStone.Amount += ele?.Amount;
            SettingAmount += ele?.SettingAmount;
          } else if (ele?.MasterManagement_DiamondStoneTypeid === 4) {
            if (ele?.IsPrimaryMetal === 1) {
              metalWt += ele?.Wt;
            }
            count++;

            metals.push(ele);
            metalRate += ele?.Rate;
            object.rate += ele?.Rate;
            object.amount += ele?.Amount;
            metalAmount += ele?.Amount;
            rowWiseMetalTotal.Amount += ele?.Amount;
            rowWiseMetalTotal.Weight += ele?.Weight;

            metalTotal.Pcs += ele?.Pcs;
            metalTotal.Amount += ele?.Amount;
            metalTotal.Weight += ele?.Weight;

          }

          else if (ele?.MasterManagement_DiamondStoneTypeid === 5) {


            findings.push(ele);
            rowWiseFindingTotal.Wt += ele?.Wt;
            rowWiseFindingTotal.Pcs += ele?.Pcs;
            rowWiseFindingTotal.Amount += ele?.Amount;
            findingTotal.Wt += ele?.Wt;
            findingTotal.Pcs += ele?.Pcs;
            findingTotal.Amount += ele?.Amount;



          }





          else if (ele?.MasterManagement_DiamondStoneTypeid === 3) {
            if (ele?.IsHSCOE !== 0) {
              otherChargess.push(ele);
            } else {
              misc.push(ele)
              rowWiseMiscTotal.Wt += ele?.Wt;
              rowWiseMiscTotal.Pcs += ele?.Pcs;
              rowWiseMiscTotal.Amount += ele?.Amount;
              Misc.Wt += ele?.Wt;
              Misc.Pcs += ele?.Pcs;
              Misc.Amount += ele?.Amount;
              otherMiscAmount += ele?.Amount;
            }
          }
        }
      });
      if (count === 1) {
        netWtLoss = e?.NetWt + e?.LossWt;
      } else if (count > 1) {
        netWtLoss = metalWt;
      }
      netWtLosss += netWtLoss;
      obj.metalRate = metalRate;
      obj.metalAmount = metalAmount;
      obj.diamonds = diamonds;
      obj.metals = metals;
      obj.findings = findings;
      obj.colors = colors;
      obj.misc = misc;
      obj.netWtLoss = netWtLoss;
      obj.otherMiscAmount = otherMiscAmount;
      obj.otherTotal = otherTotal;
      obj.otherCharge = otherCharge;
      obj.otherChargess = otherChargess;
      obj.otherTotals = otherTotals;
      obj.discountElements = discountElements;
      obj.OtherCharges += otherChargess.reduce(
        (acc, cObj) => acc + cObj?.Amount,
        0
      );
      obj.rowWiseDiamondTotal = rowWiseDiamondTotal;
      obj.rowWiseColorStoneTotal = rowWiseColorStoneTotal;
      obj.rowWiseMiscTotal = rowWiseMiscTotal;
      obj.rowWiseMetalTotal = rowWiseMetalTotal;
      obj.rowWiseFindingTotal = rowWiseFindingTotal;
      obj.SettingAmount = SettingAmount;
      newArr.push(obj);
      if (e?.GroupJob !== "") {
        let findRecord = metalArr.findIndex(
          (elem) => elem.groupjob === e?.GroupJob
        );
        if (findRecord === -1) {
          metalArr.push(object);
        } else {
          metalArr[findRecord].netwt += object.netwt;
          metalArr[findRecord].rate += object.rate;
          metalArr[findRecord].amount += object.amount;
          metalArr[findRecord].grosswt += object.grosswt;
        }
      }
    });
    let taxValue = taxGenrator(data?.BillPrint_Json[0], TotalAmount);
    let taxess =
      taxValue?.reduce(
        (acc, cObj) =>
          acc + +cObj?.amount / data?.BillPrint_Json[0]?.CurrencyExchRate, 0
      ) +
      data?.BillPrint_Json[0]?.AddLess /
      data?.BillPrint_Json[0]?.CurrencyExchRate;

    setTotal({
      ...total,
      netWtLoss: netWtLosss,
      metalAmount: metalAmounts,
      diamondTotal: diamondTotal,
      colorStone: colorStone,
      Misc: Misc,
      metalTotal: metalTotal,
      findingTotal: findingTotal,
      otherAmount: otherAmount,
      MakingAmount: MakingAmount,
      DiscountAmt: DiscountAmt,
      TotalAmount: TotalAmount,
      amountAfterDiscount:
        TotalAmount / data?.BillPrint_Json[0]?.CurrencyExchRate + taxess,
      DiaSettignAmount: DiaSettignAmount,
      clrStoneSettignAmount: clrStoneSettignAmount,
    });

    setTaxes(taxValue);

    newArr?.sort((a, b) => {
      // First, compare based on Categoryname
      if (a.Categoryname < b.Categoryname) return -1;
      if (a.Categoryname > b.Categoryname) return 1;

      // If Categoryname is the same, compare based on SrJobno
      if (a.SrJobno < b.SrJobno) return -1;
      if (a.SrJobno > b.SrJobno) return 1;
      // If both Categoryname and SrJobno are the same, return 0
      return 0;
    });



    const processJewelryData = (newOne) => {
      return newOne.map((obj) => {
        const diamondMap = new Map();
        obj.diamonds.forEach((diamond) => {
          const key = `${diamond.ShapeName}_${diamond.QualityName}_${diamond.Colorname}_${diamond.SizeName}_${diamond.Rate}`;
          if (diamondMap.has(key)) {
            let existingDiamond = diamondMap.get(key);
            existingDiamond.Wt += diamond.Wt; // Merge weight
            existingDiamond.Amount += diamond.Amount; // Merge amount
            existingDiamond.Pcs += diamond.Pcs; // Merge pieces
          } else {
            diamondMap.set(key, { ...diamond });
          }
        });

        const colorMap = new Map();
        obj.colors.forEach((color) => {
          const key = `${color.ShapeName}_${color.QualityName}_${color.Colorname}_${color.SizeName}_${color.Rate}`;
          if (colorMap.has(key)) {
            let existingColor = colorMap.get(key);
            existingColor.Wt += color.Wt; // Merge weight
            existingColor.Amount += color.Amount; // Merge amount
            existingColor.Pcs += color.Pcs; // Merge pieces
          } else {
            colorMap.set(key, { ...color });
          }
        });

        return {
          ...obj,
          diamonds: Array.from(diamondMap.values()),
          colors: Array.from(colorMap.values())
        };
      });
    };

    const updatedData = processJewelryData(newArr);
    setData(updatedData);
  };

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
  }, []);

  const processDiamonds = (diamonds) => {
    if (!Array.isArray(diamonds) || diamonds.length === 0) return [];

    const grouped = diamonds?.reduce((acc, el) => {
      const key = `${el.ShapeName}-${el.QualityName}-${el.Colorname}-${el.SizeName}`;

      if (!acc[key]) {
        acc[key] = { ...el, Wt: el.Wt, Amount: el.Amount, count: 1 };
      } else {
        acc[key].Wt += el.Wt;
        acc[key].Amount += el.Amount;
        acc[key].count += 1;
      }

      return acc;
    }, {});

    return Object.values(grouped).reduce((finalList, item) => {
      if (item.count === 1) {
        // If only one entry, keep as is
        finalList.push(item);
      } else {
        // If merged, push merged entry
        finalList.push({ ...item, count: undefined });
      }
      return finalList;
    }, []);
  };

  function extractTextFromHTML(htmlString) {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = htmlString;

    return tempDiv.textContent || tempDiv.innerText || "";
  }

  const plainText = extractTextFromHTML(json0Data?.Declaration);

  const discountCriteria = [
    { key: 'DiamondDiscount', isAmountKey: 'IsDiamondDiscInAmount', label: 'Diamond', disAmount: "DiamondDiscountAmount" },
    { key: 'MetalDiscount', isAmountKey: 'IsMetalDiscInAmount', label: 'Metal', disAmount: "MetalDiscountAmount" },
    { key: 'StoneDiscount', isAmountKey: 'IsStoneDiscInAmount', label: 'Colorstone', disAmount: "StoneDiscountAmount" },
    { key: 'LabourDiscount', isAmountKey: 'IsLabourDiscInAmount', label: 'Labour', disAmount: "LabourDiscountAmount" },
    { key: 'SolitaireDiscount', isAmountKey: 'IsSolitaireDiscInAmount', label: 'Solitaire', disAmount: "SolitaireDiscountAmount1" },
    { key: 'MiscDiscount', isAmountKey: 'IsMiscDiscInAmount', label: 'Misc', disAmount: "MiscDiscountAmount" },
  ];

  // =====================================================================
  // ===================== EXCEL TABLE (hidden, flag aware) ==============
  // =====================================================================
  const renderExcelTable = () => {
    const R = json0Data?.CurrencyExchRate;

    const B = "1px solid #000";
    const bgColor = { backgroundColor: "#F5F5F5" };
    const bgHead = { backgroundColor: "#E8E8E8" };
    const cellB = { border: B, verticalAlign: "top" };
    const right = { textAlign: "right" };
    const center = { textAlign: "center" };
    const wrap = { wordBreak: "break-word", overflowWrap: "break-word", wordWrap: "break-word" };
    const bold = { fontWeight: "bold" };
    const tb = { ...cellB, ...bgColor };

    // Columns: Sr(1) Jewelcode(1) Diamond(6) Metal(5) Stone&Misc(5) Labour(2) Other(2) Price(1)
    const N = 23;

    const hasLoss = !!data?.find((e) => e?.LossWt !== 0);

    // ---------- bill / ship / right blocks ----------
    const clean = (arr) => arr.filter((x) => x !== undefined && x !== null && String(x).trim() !== "");
    const billLine2 =
      `${json0Data?.customerfirmname || ""}` +
      `${json0Data?.customerAddress2 ? `, ${json0Data.customerAddress2}` : ""}` +
      `${json0Data?.customerAddress1 ? ` ${json0Data.customerAddress1}` : ""}` +
      `${json0Data?.customerAddress3 ? ` ${json0Data.customerAddress3}` : ""}` +
      `${json0Data?.customercity1 ? ` ${json0Data.customercity1}` : ""}` +
      `${json0Data?.PinCode ? ` - ${json0Data.PinCode}` : ""}`;
    const billLine3 =
      `${json0Data?.customeremail1 !== "" ? json0Data?.customeremail1 : ""} ` +
      `${json0Data?.vat_cst_pan !== " " ? json0Data?.vat_cst_pan : ""}` +
      `${json0Data?.Cust_CST_STATE_No !== "" ? `${json0Data?.Cust_CST_STATE}` : ""}` +
      `${json0Data?.Cust_CST_STATE_No !== "" ? `- ${json0Data?.Cust_CST_STATE_No}` : ""}`;
    const billLines = clean([json0Data?.lblBillTo, billLine2, billLine3]);
    const shipLines = clean(["Ship To,", json0Data?.customerfirmname, ...(json0Data?.address || [])]);
    const rightLines = [
      { l: "INVOICE NO : ", v: json0Data?.InvoiceNo },
      { l: "DATE : ", v: json0Data?.EntryDate },
    ];
    const custRows = Math.max(billLines.length, shipLines.length, rightLines.length);

    return (
      <table id="packinglist1s-table-to-xls" style={{ borderCollapse: "collapse" }}>
        <tbody>
          {/* ---------- Header ---------- */}
          <tr>
            <td colSpan={N} style={{ textAlign: "center", verticalAlign: "middle" }} height={80}>
              {isImageWorking && json0Data?.PrintLogo !== "" && (
                <img src={json0Data?.PrintLogo} alt="" onError={handleImageErrors} width={100} height={80} />
              )}
            </td>
          </tr>
          <tr>
            <td colSpan={N} style={center}>
              {json0Data?.CompanyAddress} {json0Data?.CompanyAddress2} {json0Data?.CompanyCity} - {json0Data?.CompanyPinCode}
            </td>
          </tr>
          <tr>
            <td colSpan={N} style={{ ...center, ...bold, fontSize: "16px", ...bgHead }}>
              {json0Data?.PrintHeadLabel || NB}
            </td>
          </tr>

          <tr><td colSpan={N}>{NB}</td></tr>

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
            <th rowSpan={2} width={40} style={{ ...cellB, ...bgHead, ...center }}>Sr. No.</th>
            <th rowSpan={2} width={150} style={{ ...cellB, ...bgHead, ...center }}>Jewelcode</th>
            <th colSpan={6} style={{ ...cellB, ...bgHead, ...center }}>Diamond</th>
            <th colSpan={5} style={{ ...cellB, ...bgHead, ...center }}>Metal</th>
            <th colSpan={5} style={{ ...cellB, ...bgHead, ...center }}>Stone &amp; Misc</th>
            <th colSpan={2} style={{ ...cellB, ...bgHead, ...center }}>Labour</th>
            <th colSpan={2} style={{ ...cellB, ...bgHead, ...center }}>Other</th>
            <th rowSpan={2} width={90} style={{ ...cellB, ...bgHead, ...center }}>Price</th>
          </tr>
          <tr>
            <th width={80} style={{ ...cellB, ...bgHead, ...center }}>Shape</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Size</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
            <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={110} style={{ ...cellB, ...bgHead, ...center }}>Kt</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Gr Wt</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>{hasLoss ? "N + L" : "Net Wt"}</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={90} style={{ ...cellB, ...bgHead, ...center }}>Shape</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Wt</th>
            <th width={40} style={{ ...cellB, ...bgHead, ...center }}>Pcs</th>
            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={60} style={{ ...cellB, ...bgHead, ...center }}>Rate</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>

            <th width={90} style={{ ...cellB, ...bgHead, ...center }}>Code</th>
            <th width={70} style={{ ...cellB, ...bgHead, ...center }}>Amount</th>
          </tr>

          {/* ---------- Rows ---------- */}
          {data?.length > 0 &&
            data?.map((e, i) => {
              const discountDisplay = discountCriteria
                .filter(({ key }) => e?.[key] > 0)
                .map(({ key, isAmountKey, label }) => {
                  const num = Number(e[key]);
                  const decimals = e[isAmountKey] === 1 ? 3 : 2;
                  const val = num.toFixed(decimals);
                  return e[isAmountKey] === 0 ? `${val}% @${label} Amount ` : `${val} @${label} Amount`;
                })
                .join(', ');

              const mergedMetals = mergeMetals(e?.metals);
              const mergedFindings = mergeFindings(e?.findings);
              const { findings: finalFindings, metals: finalMetals } =
                mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals, false);

              // same condition as print (always true, since e.discountDisplay is never set)
              const hasDiscount = e?.discountDisplay !== 0;
              const rowSpan = hasDiscount ? 3 : 2;

              const jewelCode =
                atob(evn)?.toLowerCase() === "quote"
                  ? e?.designno
                  : e?.JewelCodePrefix?.slice(0, 2) +
                  e?.Category_Prefix?.slice(0, 2) +
                  e?.SrJobno?.split("/")[1];

              // ---- Diamond lines ----
              const diaLines = (e?.diamonds || []).map((el) => ({
                shape: `${el?.Shape_Code ?? ""} ${diaQlty ? (el?.QualityName ?? "") : ""}`.trim(),
                size:
                  el?.CustomSize !== "" && el?.SizeName?.toLowerCase() === "custom"
                    ? `C:${el?.CustomSize}`
                    : el?.SizeName,
                wt: NumberWithCommas(el?.Wt, 3),
                pcs: NumberWithCommas(el?.Pcs, 0),
                rate: NumberWithCommas(el?.Rate, 2),
                amount: NumberWithCommas(el?.Amount / R, 2),
              }));

              // ---- Metal lines (same logic as print) ----
              const metalLines = [];
              finalMetals?.forEach((el, indd) => {
                metalLines.push({
                  kt: e?.MetalTypePurity,
                  gr: el?.IsPrimaryMetal === 1 ? NumberWithCommas(e?.grosswt, 3) : "",
                  net: NumberWithCommas(el?.Weight, 3),
                  rate: NumberWithCommas(el?.Rate, 2),
                  amount: indd === 0 ? NumberWithCommas(el?.Amount / (R || 1), 2) : "",
                });
              });
              if (finalFindings?.length > 0) {
                finalMetals?.forEach((el, indd) => {
                  metalLines.push({
                    kt: e?.GroupJob !== "" ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName,
                    gr: "",
                    net: NumberWithCommas(e?.Wt, 3),
                    rate: NumberWithCommas(el?.Rate, 2),
                    amount: indd === 0 ? NumberWithCommas(el?.Amount / (R || 1), 2) : "",
                  });
                });
              }

              // ---- Stone & Misc lines ----
              const stoneLines = [];
              e?.colors?.forEach((el) => {
                stoneLines.push({
                  shape: el?.ShapeName,
                  wt: NumberWithCommas(el?.Wt, 2),
                  pcs: NumberWithCommas(el?.Pcs, 0),
                  rate: NumberWithCommas(el?.Rate, 2),
                  amount: NumberWithCommas(el?.Amount / R, 2),
                });
              });
              if (misc) {
                e?.misc?.forEach((el) => {
                  stoneLines.push({
                    shape: `M: ${el?.ShapeName}`,
                    wt: NumberWithCommas(el?.Wt, 2),
                    pcs: NumberWithCommas(el?.Pcs, 0),
                    rate: NumberWithCommas(el?.Rate, 2),
                    amount: NumberWithCommas(el?.Amount / R, 2),
                  });
                });
              }

              // ---- Other lines ----
              const otherLines = [];
              e?.otherChargess?.forEach((ele) => {
                if (ele?.Amount !== 0) {
                  otherLines.push({ label: ele?.ShapeName, value: NumberWithCommas(ele?.Amount / R, 2) });
                }
              });
              if (e?.otherMiscAmount !== 0 && misc === false) {
                otherLines.push({ label: "Other", value: NumberWithCommas(e?.otherMiscAmount / R, 2) });
              }
              e?.otherCharge?.forEach((ele, ind) => {
                if (+ele?.value !== 0 && ind <= 2) {
                  otherLines.push({ label: ele?.label, value: NumberWithCommas(+ele?.value, 2) });
                }
              });
              if (e?.TotalDiamondHandling !== 0) {
                otherLines.push({ label: "Charges Handling", value: NumberWithCommas(e?.TotalDiamondHandling, 2) });
              }

              // ---- per job totals (same expressions as print) ----
              const stoneWtTotal =
                (e?.rowWiseColorStoneTotal.Wt !== 0 || e?.rowWiseMiscTotal.Wt !== 0) && misc
                  ? NumberWithCommas(e?.rowWiseColorStoneTotal.Wt + e?.rowWiseMiscTotal.Wt, 2)
                  : NumberWithCommas(e?.rowWiseColorStoneTotal.Wt, 2);
              const stonePcsTotal =
                (e?.rowWiseColorStoneTotal.Pcs !== 0 || e?.rowWiseMiscTotal.Pcs !== 0) && misc
                  ? NumberWithCommas(e?.rowWiseColorStoneTotal.Pcs + e?.rowWiseMiscTotal.Pcs, 0)
                  : NumberWithCommas(e?.rowWiseColorStoneTotal.Pcs, 0);
              const stoneAmtTotal =
                (e?.rowWiseColorStoneTotal.Amount !== 0 || e?.rowWiseMiscTotal.Amount !== 0) && misc
                  ? NumberWithCommas(e?.rowWiseColorStoneTotal.Amount + e?.rowWiseMiscTotal.Amount / R, 2)
                  : NumberWithCommas(e?.rowWiseColorStoneTotal.Amount / R, 2);

              const labourTotalText = NumberWithCommas((e?.MakingAmount + e?.SettingAmount) / R, 2);
              const otherTotalText = misc
                ? NumberWithCommas(e?.otherTotals / R, 2)
                : NumberWithCommas(e?.otherTotals + e?.otherMiscAmount / R, 2);
              const priceText = NumberWithCommas(e?.UnitCost / R, 2);

              const metalNetTotal = e?.rowWiseMetalTotal?.Weight + e?.rowWiseFindingTotal?.Wt;

              return (
                <React.Fragment key={i}>
                  {/* ---- detail row ---- */}
                  <tr>
                    <td rowSpan={rowSpan} style={{ ...cellB, ...center }}>{NumberWithCommas(i + 1, 0)}</td>

                    <td rowSpan={rowSpan} style={{ ...cellB, ...wrap }}>
                      <div>{jewelCode}</div>
                      <div style={center}>
                        <img src={e?.DesignImage} alt="" width="80" height="80" onError={handleImageError} />
                      </div>
                      {e?.HUID !== "" && <div style={center}>HUID-{e?.HUID}</div>}
                      {e?.lineid !== "" && <div style={center}>{e?.lineid}</div>}
                    </td>

                    {/* Diamond */}
                    <td style={{ ...cellB, ...wrap }}><Stack lines={diaLines} field="shape" /></td>
                    <td style={{ ...cellB, ...center }}><Stack lines={diaLines} field="size" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="wt" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="pcs" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="rate" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={diaLines} field="amount" /></td>

                    {/* Metal */}
                    <td style={{ ...cellB, ...wrap }}><Stack lines={metalLines} field="kt" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="gr" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="net" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="rate" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={metalLines} field="amount" /></td>

                    {/* Stone & Misc */}
                    <td style={{ ...cellB, ...wrap }}><Stack lines={stoneLines} field="shape" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="wt" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="pcs" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="rate" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={stoneLines} field="amount" /></td>

                    {/* Labour */}
                    <td style={{ ...cellB, ...right }}>{NumberWithCommas(e?.MaKingCharge_Unit, 2)}</td>
                    <td style={{ ...cellB, ...right }}>{labourTotalText}</td>

                    {/* Other */}
                    <td style={{ ...cellB, ...wrap, ...right }}><Stack lines={otherLines} field="label" /></td>
                    <td style={{ ...cellB, ...right }}><Stack lines={otherLines} field="value" /></td>

                    {/* Price */}
                    <td style={{ ...cellB, ...right, ...bold }}>{priceText}</td>
                  </tr>

                  {/* ---- per job total row ---- */}
                  <tr>
                    {/* Diamond totals */}
                    <td style={tb}>{NB}</td>
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.rowWiseDiamondTotal.Wt !== 0 ? NumberWithCommas(e?.rowWiseDiamondTotal.Wt, 3) : NB}
                    </td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.rowWiseDiamondTotal.Pcs !== 0 ? NumberWithCommas(e?.rowWiseDiamondTotal.Pcs, 0) : NB}
                    </td>
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.rowWiseDiamondTotal.Amount !== 0 ? NumberWithCommas(e?.rowWiseDiamondTotal.Amount / R, 2) : NB}
                    </td>

                    {/* Metal totals */}
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.rowWiseMetalTotal.grossWt !== 0 ? NumberWithCommas(e?.rowWiseMetalTotal.grossWt, 3) : NB}
                    </td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {metalNetTotal !== 0 ? NumberWithCommas(metalNetTotal, 3) : NB}
                    </td>
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>
                      {e?.rowWiseMetalTotal.Amount !== 0
                        ? NumberWithCommas((e?.rowWiseMetalTotal.Amount + e?.rowWiseFindingTotal.Amount) / R, 2)
                        : NB}
                    </td>

                    {/* Stone & Misc totals */}
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>{stoneWtTotal}</td>
                    <td style={{ ...tb, ...right, ...bold }}>{stonePcsTotal}</td>
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>{stoneAmtTotal}</td>

                    {/* Labour total */}
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>{labourTotalText}</td>

                    {/* Other total */}
                    <td style={tb}>{NB}</td>
                    <td style={{ ...tb, ...right, ...bold }}>{otherTotalText}</td>

                    {/* Price */}
                    <td style={{ ...tb, ...right, ...bold }}>{priceText}</td>
                  </tr>

                  {/* ---- discount row ---- */}
                  {hasDiscount && (
                    <tr>
                      <td colSpan={N - 5} style={tb}>{NB}</td>
                      <td colSpan={3} style={{ ...tb, ...right, ...bold }}>
                        Discount {discountDisplay || `${NumberWithCommas(e?.Discount, 2)} @ Total Amount`}
                      </td>
                      <td style={{ ...tb, ...right, ...bold }}>
                        {NumberWithCommas(e?.DiscountAmt / R, 2)}
                      </td>
                      <td style={{ ...tb, ...right, ...bold }}>
                        {NumberWithCommas(e?.TotalAmount / R, 2)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}

          {/* ---------- Main total ---------- */}
          <tr>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...center, ...bold }}>Total</td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{NumberWithCommas(total?.diamondTotal?.Wt, 2)}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{NumberWithCommas(total?.diamondTotal?.Pcs, 0)}</td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(total?.diamondTotal?.Amount / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>{NumberWithCommas(total?.metalTotal?.grossWt, 3)}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(total?.metalTotal?.Weight + total?.findingTotal?.Wt, 3)}
            </td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas((total?.metalTotal?.Amount + total?.findingTotal?.Amount) / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {misc ? NumberWithCommas(total?.colorStone?.Wt + total?.Misc?.Wt, 2) : NumberWithCommas(total?.colorStone?.Wt, 2)}
            </td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {misc ? total?.colorStone?.Pcs + total?.Misc?.Pcs : total?.colorStone?.Pcs}
            </td>
            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {misc
                ? NumberWithCommas(total?.colorStone?.Amount + total?.Misc?.Amount / R, 2)
                : NumberWithCommas(total?.colorStone?.Amount / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(
                (total?.MakingAmount + total?.DiaSettignAmount + total?.clrStoneSettignAmount) / R,
                2
              )}
            </td>

            <td style={{ ...cellB, ...bgHead }}>{NB}</td>
            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {misc
                ? NumberWithCommas(total?.otherAmount / R, 2)
                : NumberWithCommas(total?.otherAmount + total?.Misc?.Amount / R, 2)}
            </td>

            <td style={{ ...cellB, ...bgHead, ...right, ...bold }}>
              {NumberWithCommas(total?.TotalAmount / R, 2)}
            </td>
          </tr>

          {/* ---------- Taxes & Total ---------- */}
          <tr>
            <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
            <td colSpan={3} style={right}>Total Discount</td>
            <td style={{ ...right, borderRight: B }}>
              {NumberWithCommas(total?.DiscountAmt / R, 2)}
            </td>
          </tr>
          {taxes?.map((t, i) => (
            <tr key={`tax-${i}`}>
              <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>{t?.name} @ {t?.per}</td>
              <td style={{ ...right, borderRight: B }}>{NumberWithCommas(+t?.amount / R, 2)}</td>
            </tr>
          ))}
          {json0Data?.AddLess !== 0 && (
            <tr>
              <td colSpan={N - 4} style={{ borderLeft: B }}>{NB}</td>
              <td colSpan={3} style={right}>{json0Data?.AddLess > 0 ? "Add" : "Less"}</td>
              <td style={{ ...right, borderRight: B }}>{NumberWithCommas(json0Data?.AddLess / R, 2)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={N - 4} style={{ borderLeft: B, borderBottom: B }}>{NB}</td>
            <td colSpan={3} style={{ ...right, ...bold, borderBottom: B }}>Grand Total</td>
            <td style={{ ...right, ...bold, borderRight: B, borderBottom: B }}>
              {NumberWithCommas(total?.amountAfterDiscount, 2)}
            </td>
          </tr>

          {/* ---------- Terms & Condition ---------- */}
          {plainText && (
            <>
              <tr><td colSpan={N}>{NB}</td></tr>
              <tr><td colSpan={N} style={bold}>Terms &amp; Condition:</td></tr>
              <tr>
                <td
                  colSpan={N}
                  style={{ verticalAlign: "top", ...wrap }}
                  dangerouslySetInnerHTML={{ __html: json0Data?.Declaration }}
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
        <>
          <div
            className={`container max_width_container pad_60_allPrint ${style?.container} px-1`}
          >
            {/* print Button */}
            <div className="printBtn_sec d-flex justify-content-end align-items-center pt-4 mb-2 d_none_pcl1">
              <div className="mx-1 d-flex align-items-center">
                <input
                  type="checkbox"
                  value={diaQlty}
                  onChange={() => checkDiaQlty()}
                  id="diaqlty"
                />
                <label
                  htmlFor="diaqlty"
                  className={`mx-2 user-select-none fspcl ${style?.CheckBxFnt}`}
                >
                  Diamond Quality
                </label>
              </div>
              <div className="mx-1 d-flex align-items-center">
                <input
                  type="checkbox"
                  checked={misc}
                  onChange={checkMisc}
                  id="misc"
                />
                <label
                  htmlFor="misc"
                  className={`mx-2 user-select-none fspcl ${style?.CheckBxFnt}`}
                >
                  MISC
                </label>
              </div>
              <div className={`printBtn_sec text-end`}>
                <input
                  type="button"
                  className="btn_white blue"
                  style={{ fontSize: "12px" }}
                  value="Print"
                  onClick={(e) => handlePrint(e)}
                />
              </div>

              {/* Excel export button (after Print button) */}
              <div className="ps-2">
                <button
                  type="button"
                  className="btn btn-success px-3 py-1"
                  style={{ fontSize: "12px" }}
                  onClick={handleExcelExport}
                >
                  Excel
                </button>
              </div>
            </div>

            <div className="pclheader" style={{ marginBottom: "20px" }}>
              <div className="orailpcl">
                {isImageWorking && (json0Data?.PrintLogo !== "" && <img src={json0Data?.PrintLogo} alt="" className='w-100 h-auto ms-auto d-block object-fit-contain' onError={handleImageErrors} height={120} width={150} style={{ maxWidth: "100px" }} />)}
              </div>
              <div className="addresspcl fspcl">
                {json0Data?.CompanyAddress}{" "}
                {json0Data?.CompanyAddress2}{" "}
                {json0Data?.CompanyCity} -{" "}
                {json0Data?.CompanyPinCode}{" "}
              </div>
              <div className="pclheaderplist mb_5_pcl fs_head_pcl" style={{}}>
                {json0Data?.PrintHeadLabel}
              </div>
            </div>

            {/* customer header */}
            <div className={`d-flex mt-1 mb-1 ${style?.brall_pcls} ${style?.spbrWord}`}>
              <div className={`${style?.bright_pcls} p-1 ${style?.com_fs_pcl3}`} style={{ width: "35%" }}>
                <div>{json0Data?.lblBillTo}</div>
                <div
                  className={`px-1 ${style?.fsgdp10_pcl7_3}`}
                  style={{ whiteSpace: "normal", wordBreak: "break-word" }}
                >
                  <b className={`${style?.fs_14_pcls}`}>{json0Data?.customerfirmname}</b>
                  {json0Data?.customerAddress2 &&
                    `, ${json0Data.customerAddress2}`}
                  {json0Data?.customerAddress1 &&
                    ` ${json0Data.customerAddress1}`}
                  {json0Data?.customerAddress3 &&
                    ` ${json0Data.customerAddress3}`}
                  {json0Data?.customercity1 &&
                    ` ${json0Data.customercity1}`}
                  {json0Data?.PinCode && ` - ${json0Data.PinCode}`}
                </div>
                <div className="px-1">
                  {json0Data?.customeremail1 !== "" && json0Data?.customeremail1}&nbsp;
                  {json0Data?.vat_cst_pan !== " " && json0Data?.vat_cst_pan}
                  {json0Data?.Cust_CST_STATE_No !== "" && `${json0Data?.Cust_CST_STATE}`}
                  {json0Data?.Cust_CST_STATE_No !== "" && `- ${json0Data?.Cust_CST_STATE_No}`}
                </div>
              </div>
              <div className={`${style?.bright_pcls} p-1 ${style?.com_fs_pcl3}`} style={{ width: "35%" }}>
                <div>Ship To,</div>
                <div className={`px-1 ${style?.fsgdp10_pcl7_3}`}>
                  <b className={`${style?.fs_14_pcls}`}>{json0Data?.customerfirmname}</b>
                  {json0Data?.address?.map((e, i) => {
                    return (
                      <div key={i}>
                        {e}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className={`p-1 ${style?.com_fs_pcl3}`} style={{ width: "30%" }}>
                <div className={`d-flex align-items-center`}>
                  <div className={`fw-bold ${style?.billbox_pcls}`}>INVOICE NO </div>
                  <div>{json0Data?.InvoiceNo}</div>
                </div>
                <div className={`d-flex align-items-center`}>
                  <div className={`fw-bold ${style?.billbox_pcls}`}>DATE </div>
                  <div>{json0Data?.EntryDate}</div>
                </div>
              </div>
            </div>

            {/* Table Header */}
            <div
              className={`border-grey border-start border-end border-top mb-1 no_break ${style?.rowWisePad} ${style?.rowHeader} ${style?.word_break}`}
            >
              <div className={`d-flex border-bottom lightGrey`}>
                <div
                  className={`${style?.pad_1} fw-bold ${style?.srNo} border-end`}
                >
                  <div className="d-grid h-100">
                    <p
                      className="d-flex justify-content-center align-items-center text-center"
                      style={{ wordBreak: "normal" }}
                    >
                      Sr. No.
                    </p>
                  </div>
                </div>
                <div
                  className={`${style?.pad_1} fw-bold ${style?.design} border-end`}
                >
                  <div className="d-grid h-100">
                    <p className="d-flex justify-content-center align-items-center text-center">
                      Jewelcode
                    </p>
                  </div>
                </div>
                <div
                  className={` fw-bold ${style?.diamond} border-end d-flex flex-wrap`}
                >
                  <div className="d-grid h-100 w-100">
                    <p className="d-flex w-100 fw-bold justify-content-center text-center">
                      Diamond
                    </p>
                    <div className="d-flex w-100 border-top">
                      <p className={`col-2 text-center border-end `}>Shape</p>
                      <p className={`col-2  border-end text-center `}>Size</p>
                      <p className={`col-2  border-end text-center `}>Wt</p>
                      <p className={`col-2  border-end text-center `}>Pcs</p>
                      <p className={`col-2  border-end text-center `}>Rate</p>
                      <p className={`col-2 text-center`}>Amount</p>
                    </div>
                  </div>
                </div>
                <div className={` fw-bold ${style?.metal} border-end`}>
                  <div className="d-grid h-100 w-100">
                    <p className="d-flex w-100 fw-bold justify-content-center">
                      Metal
                    </p>
                    <div className="d-flex w-100 border-top">
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Kt
                      </p>
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Gr Wt
                      </p>
                      <p className={`${style?.wid_20} text-center border-end`}>
                        {data?.find((e) => e?.LossWt !== 0) ? "N + L" : "Net Wt"}
                      </p>
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Rate
                      </p>
                      <p className={`${style?.wid_20} text-center`}>Amount</p>
                    </div>
                  </div>
                </div>
                <div className={` fw-bold ${style?.stone} border-end`}>
                  <div className="d-grid h-100 w-100">
                    <p className="d-flex w-100 fw-bold justify-content-center">
                      Stone & Misc
                    </p>
                    <div className="d-flex w-100 border-top">
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Shape
                      </p>
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Wt
                      </p>
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Pcs
                      </p>
                      <p className={`${style?.wid_20} text-center border-end`}>
                        Rate
                      </p>
                      <p className={`${style?.wid_20} text-center`}>Amount</p>
                    </div>
                  </div>
                </div>
                <div className={` fw-bold ${style?.labour} border-end`}>
                  <div className="d-grid h-100 w-100">
                    <p className="d-flex w-100 fw-bold justify-content-center">
                      Labour
                    </p>
                    <div className="d-flex w-100 border-top">
                      <p
                        className={`${style?.pad_1} col-6 text-center border-end`}
                      >
                        Rate
                      </p>
                      <p className={`${style?.pad_1} col-6 text-center`}>
                        Amount
                      </p>
                    </div>
                  </div>
                </div>
                <div className={` fw-bold ${style?.other} border-end`}>
                  <div className="d-grid h-100 w-100">
                    <p className="d-flex w-100 fw-bold justify-content-center">
                      Other
                    </p>
                    <div className="d-flex w-100 border-top">
                      <p
                        className={`${style?.pad_1} col-6 text-center border-end`}
                      >
                        Code
                      </p>
                      <p className={`${style?.pad_1} col-6 text-center`}>
                        Amount
                      </p>
                    </div>
                  </div>
                </div>
                <div className={`${style?.pad_1} fw-bold ${style?.price}`}>
                  <div className="d-grid h-100">
                    <p className="d-flex justify-content-center align-items-center">
                      Price
                    </p>
                  </div>
                </div>
              </div>
            </div>




            {/* Table Data */}
            {data?.length > 0 &&

              data?.map((e, i) => {


                console.log("TCL: eeee", e)
                const discountDisplay = discountCriteria
                  .filter(({ key }) => e?.[key] > 0) // Only include non-zero discounts
                  .map(({ key, isAmountKey, label, disAmount }) => {
                    const num = Number(e[key]); // ensure it's a number
                    const am = Number(e[disAmount])
                    const decimals = e[isAmountKey] === 1 ? 3 : 2; // 0 => 3 decimals, 1 => 2 decimals
                    const val = num.toFixed(decimals); // fixed decimals
                    return e[isAmountKey] === 0 ? `${val}% @${label} Amount ` : `${val} @${label} Amount`;
                  })
                  .join(', ');


                const mergedMetals = mergeMetals(e?.metals);
                const mergedFindings = mergeFindings(e?.findings);

                const { findings: finalFindings, metals: finalMetals } =
                  mergeFindingsIntoPrimaryMetal(mergedFindings, mergedMetals, false);


                console.log("TCL:discountDisplay ", discountDisplay)
                return (
                  <div
                    key={i}
                    className={`border-top no_break ${style?.rowWisePad} ${style?.word_break}`}
                  >
                    <div className={`${style?.pbia_pcl3} border-start border-end border-grey`}>
                      <div className={`d-flex ${style?.packingListRow}`}>
                        <div
                          className={`${style?.pad_1} ${style?.srNo} border-end text-center`}
                        >
                          <p>{NumberWithCommas(i + 1, 0)}</p>
                        </div>

                        {/* Jewelcode */}
                        <div
                          className={`${style?.pad_1}  ${style?.design} border-end`}
                        >
                          <div className="d-grid h-100">
                            <p className="d-flex ps-1 align-items-center">
                              {atob(evn)?.toLowerCase() === "quote"
                                ? e?.designno
                                : e?.JewelCodePrefix?.slice(0, 2) +
                                e?.Category_Prefix?.slice(0, 2) +
                                e?.SrJobno?.split("/")[1]}
                            </p>
                            <img
                              src={e?.DesignImage}
                              alt=""
                              className={`w-100 ${style?.img} pb-1`}
                              onError={handleImageError}
                            />
                            {e?.HUID !== "" && (
                              <p className="text-center">HUID-{e?.HUID}</p>
                            )}
                          </div>
                        </div>

                        {/* Diamond */}
                        <div
                          className={` ${style?.diamond} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100 ">
                            <div
                              className={`col-2 border-end pb-3 position-relative h-100`}
                            >
                              {e?.diamonds.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {el?.Shape_Code} {diaQlty && el?.QualityName}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`col-2 border-end pb-3 position-relative h-100`}
                            >
                              {e?.diamonds.map((el, indd) => {
                                return (
                                  <p key={indd} className="text-center">
                                    {el?.CustomSize !== "" && el?.SizeName?.toLowerCase() === "custom"
                                      ? `C:${el?.CustomSize}`
                                      : el?.SizeName
                                    }
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`col-2 text-end border-end pb-3 position-relative h-100`}
                            >
                              {e?.diamonds.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Wt, 3)}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`col-2 text-end border-end pb-3 position-relative h-100 `}
                            >
                              {e?.diamonds.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Pcs, 0)}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`col-2 text-end border-end pb-3 position-relative h-100`}
                            >
                              {e?.diamonds.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Rate, 2)}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`col-2 text-end pb-3 position-relative h-100`}
                            >
                              {e?.diamonds.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(
                                      el?.Amount / json0Data?.CurrencyExchRate,
                                      2
                                    )}
                                  </p>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Metal */}
                        <div
                          className={` ${style?.metal} border-end d-flex flex-wrap`}
                        >
                          {finalMetals.map((el, indd) => (

                            <div key={indd} className={`d-flex w-100 ${finalFindings?.length == 0 && indd == finalMetals?.length - 1 ? "h-100" : ""}`}>
                              {/* Metal Type & Purity */}
                              <div className={`${style?.wid_20} border-end ${style?.no_word_break}`}>
                                <p>{e?.MetalTypePurity}</p>
                              </div>

                              {/* Gross Weight */}
                              <div className={`${style?.wid_20} text-end border-end`}>
                                <p>{el?.IsPrimaryMetal === 1 ? NumberWithCommas(e?.grosswt, 3) : ""}</p>
                              </div>

                              {/* Net Weight Loss */}
                              <div className={`${style?.wid_20} text-end border-end`}>
                                <p>{NumberWithCommas(el?.Weight, 3)}</p>
                              </div>

                              {/* Rate */}
                              <div className={`${style?.wid_20} text-end border-end`}>
                                <p>{NumberWithCommas(el?.Rate, 2)}</p>
                              </div>

                              {/* Amount */}
                              <div className={`${style?.wid_20} text-end`}>
                                <p>
                                  {indd === 0
                                    ? NumberWithCommas(
                                      el?.Amount / (json0Data?.CurrencyExchRate || 1),
                                      2
                                    )
                                    : ""}
                                </p>
                              </div>
                            </div>
                          ))}

                          {finalFindings?.length > 0 && (
                            finalMetals.map((el, indd) => (
                              <div key={indd} className={`d-flex w-100 ${indd == finalFindings?.length - 1 ? "h-100" : ""}`}>
                                {/* Metal Type & Purity */}
                                <div className={`${style?.wid_20} border-end ${style?.no_word_break}`}>

                                  <p>{e?.GroupJob !== '' ? "FINDING ACCESSORIES" : el?.FindingTypename + " " + el?.QualityName}</p>
                                </div>

                                {/* Gross Weight */}
                                <div className={`${style?.wid_20} text-end border-end`}>
                                </div>

                                {/* Net Weight Loss */}
                                <div className={`${style?.wid_20} text-end border-end`}>
                                  <p>{NumberWithCommas(e?.Wt, 3)}</p>
                                </div>

                                {/* Rate */}
                                <div className={`${style?.wid_20} text-end border-end`}>
                                  <p>{NumberWithCommas(el?.Rate, 2)}</p>
                                </div>

                                {/* Amount */}
                                <div className={`${style?.wid_20} text-end`}>
                                  <p>
                                    {indd === 0
                                      ? NumberWithCommas(
                                        el?.Amount / (json0Data?.CurrencyExchRate || 1),
                                        2
                                      )
                                      : ""}
                                  </p>
                                </div>
                              </div>
                            ))

                          )}
                        </div>

                        {/* Stone */}
                        <div
                          className={` ${style?.stone} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div
                              className={`${style?.wid_20} border-end position-relative h-100 pb-3`}
                            >
                              {e?.colors.map((el, indd) => {
                                return <p key={indd}>{el?.ShapeName}</p>;
                              })}
                              {misc && e?.misc.map((el, indd) => {
                                return <p key={indd}>M: {el?.ShapeName}</p>;
                              })}
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end position-relative h-100 pb-3`}
                            >
                              {e?.colors.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Wt, 2)}
                                  </p>
                                );
                              })}
                              {misc && e?.misc.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Wt, 2)}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end position-relative h-100 pb-3`}
                            >
                              {e?.colors.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Pcs, 0)}
                                  </p>
                                );
                              })}
                              {misc && e?.misc.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Pcs, 0)}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end position-relative h-100 pb-3`}
                            >
                              {e?.colors.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Rate, 2)}
                                  </p>
                                );
                              })}
                              {misc && e?.misc.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(el?.Rate, 2)}
                                  </p>
                                );
                              })}
                            </div>
                            <div
                              className={`${style?.wid_20} text-end position-relative h-100 pb-3`}
                            >
                              {e?.colors.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(
                                      el?.Amount / json0Data?.CurrencyExchRate,
                                      2
                                    )}
                                  </p>
                                );
                              })}
                              {misc && e?.misc.map((el, indd) => {
                                return (
                                  <p key={indd}>
                                    {NumberWithCommas(
                                      el?.Amount / json0Data?.CurrencyExchRate,
                                      2
                                    )}
                                  </p>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Labour */}
                        <div
                          className={` ${style?.labour} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div
                              className={`col-6 text-end border-end position-relative h-100 pb-3`}
                            >
                              <p>{NumberWithCommas(e?.MaKingCharge_Unit, 2)}</p>
                            </div>
                            <div
                              className={` col-6 text-end position-relative h-100 pb-3`}
                            >
                              <p>
                                {NumberWithCommas(
                                  (e?.MakingAmount + e?.SettingAmount) /
                                  json0Data?.CurrencyExchRate,
                                  2
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Other */}
                        <div
                          className={` ${style?.other} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div
                              className={` col-6 border-end position-relative h-100 pb-3`}
                            >
                              {e?.otherChargess?.map((ele, ind) => {
                                return (
                                  ele?.Amount !== 0 && (
                                    <p
                                      key={ind}
                                      className={`${style?.min_height} ${style?.spbrWord} text-end`}
                                    >
                                      {ele?.ShapeName}
                                    </p>
                                  )
                                );
                              })}

                              {(e?.otherMiscAmount !== 0 && misc === false) && (
                                <p className={`${style?.min_height} ${style?.spbrWord} text-end`}>Other</p>
                              )}

                              {e?.otherCharge?.map((ele, ind) => {
                                return (
                                  +ele?.value !== 0 &&
                                  ind <= 2 && (
                                    <p
                                      key={ind}
                                      className={`${style?.min_height} ${style?.spbrWord} text-end`}
                                    >
                                      {ele?.label}
                                    </p>
                                  )
                                );
                              })}

                              {e?.TotalDiamondHandling !== 0 && (
                                <p
                                  className={`${style?.min_height} ${style?.spbrWord} text-end`}
                                >
                                  Charges Handling
                                </p>
                              )}
                            </div>
                            <div
                              className={` col-6 text-end position-relative h-100 pb-3`}
                            >
                              {e?.otherChargess?.map((ele, ind) => {
                                return (
                                  ele?.Amount !== 0 && (
                                    <p
                                      key={ind}
                                      className={`${style?.min_height}`}
                                    >
                                      {NumberWithCommas(
                                        ele?.Amount /
                                        json0Data?.CurrencyExchRate,
                                        2
                                      )}
                                    </p>
                                  )
                                );
                              })}

                              {(e?.otherMiscAmount !== 0 && misc === false) && (
                                <p className={`${style?.min_height}`}>
                                  {NumberWithCommas(
                                    e?.otherMiscAmount /
                                    json0Data?.CurrencyExchRate,
                                    2
                                  )}
                                </p>
                              )}

                              {e?.otherCharge?.map((ele, ind) => {
                                return (
                                  +ele?.value !== 0 &&
                                  ind <= 2 && (
                                    <p
                                      key={ind}
                                      className={`${style?.min_height}`}
                                    >
                                      {NumberWithCommas(+ele?.value, 2)}
                                    </p>
                                  )
                                );
                              })}

                              {e?.TotalDiamondHandling !== 0 && (
                                <p className={`${style?.min_height}`}>
                                  {NumberWithCommas(e?.TotalDiamondHandling, 2)}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Price */}
                        <div
                          className={` fw-bold ${style?.price} d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div
                              className={` position-relative h-100 pb-3 text-end w-100`}
                            >
                              <p>
                                {NumberWithCommas(
                                  e?.UnitCost / json0Data?.CurrencyExchRate,
                                  2
                                )}{" "}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className={`${style?.pbia_pcl3} border-start border-end border-grey`}>
                      <div className={`d-flex  ${style?.packingListRow}`}>
                        <div
                          className={`${style?.pad_1} ${style?.srNo} border-end text-center`}
                        ></div>
                        <div
                          className={` ${style?.pad_1}  ${style?.design} border-end`}
                        >
                          {e?.lineid !== "" && (
                            <p className="text-center">{e?.lineid}</p>
                          )}
                        </div>
                        <div
                          className={` lightGrey ${style?.diamond} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100 ">
                            <div className={`col-2 border-end `}>
                              <p className={`w-100 border-top  fw-bold`}></p>
                            </div>
                            <div className={`col-2 border-end `}>
                              <p className={`w-100 border-top  fw-bold`}></p>
                            </div>
                            <div className={`col-2 text-end border-end `}>
                              <p className={`w-100 border-top  fw-bold`}>
                                {e?.rowWiseDiamondTotal.Wt !== 0 &&
                                  NumberWithCommas(
                                    e?.rowWiseDiamondTotal.Wt,
                                    3
                                  )}
                              </p>
                            </div>
                            <div className={`col-2 text-end border-end  `}>
                              <p className={`w-100 border-top  fw-bold`}>
                                {e?.rowWiseDiamondTotal.Pcs !== 0 &&
                                  NumberWithCommas(
                                    e?.rowWiseDiamondTotal.Pcs,
                                    0
                                  )}
                              </p>
                            </div>
                            <div className={`col-2 text-end border-end `}>
                              <p className={`w-100 border-top  fw-bold`}></p>
                            </div>
                            <div className={`col-2 text-end `}>
                              <p className={`w-100 border-top  fw-bold`}>
                                {e?.rowWiseDiamondTotal.Amount !== 0 &&
                                  NumberWithCommas(
                                    e?.rowWiseDiamondTotal.Amount /
                                    json0Data?.CurrencyExchRate,
                                    2
                                  )}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div
                          className={` lightGrey ${style?.metal} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div
                              className={`${style?.wid_20} border-end ${style?.no_word_break}`}
                            >
                              <p className={`fw-bold w-100 border-top  `}></p>
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end`}
                            >
                              <p className={`fw-bold w-100 border-top  `}>
                                {e?.rowWiseMetalTotal.grossWt !== 0 &&
                                  NumberWithCommas(
                                    e?.rowWiseMetalTotal.grossWt,
                                    3
                                  )}
                              </p>
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end`}
                            >
                              <p className={`fw-bold w-100 border-top  `}>
                                {e?.rowWiseMetalTotal?.Weight + e?.rowWiseFindingTotal?.Wt !== 0 &&
                                  NumberWithCommas(e?.rowWiseMetalTotal?.Weight + e?.rowWiseFindingTotal?.Wt, 3)}
                              </p>
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end`}
                            >
                              <p className={`fw-bold w-100 border-top  `}></p>
                            </div>
                            <div className={`${style?.wid_20} text-end`}>
                              <p className={`fw-bold w-100 border-top  `}>
                                {e?.rowWiseMetalTotal.Amount !== 0 &&
                                  NumberWithCommas(
                                    (e?.rowWiseMetalTotal.Amount + e?.rowWiseFindingTotal.Amount) /
                                    json0Data?.CurrencyExchRate,
                                    2
                                  )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* JobWise Stone-Misc Total */}
                        <div
                          className={` lightGrey ${style?.stone} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div className={`${style?.wid_20} border-end`}>
                              <p className={`fw-bold w-100 border-top `}></p>
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end `}
                            >
                              <p className={`fw-bold w-100 border-top `}>
                                {(e?.rowWiseColorStoneTotal.Wt !== 0 || e?.rowWiseMiscTotal.Wt !== 0) &&
                                  misc ? NumberWithCommas(
                                    e?.rowWiseColorStoneTotal.Wt + e?.rowWiseMiscTotal.Wt,
                                    2
                                  ) : NumberWithCommas(
                                    e?.rowWiseColorStoneTotal.Wt,
                                    2
                                  )}
                              </p>
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end `}
                            >
                              <p className={`fw-bold w-100 border-top `}>
                                {(e?.rowWiseColorStoneTotal.Pcs !== 0 || e?.rowWiseMiscTotal.Pcs !== 0) &&
                                  misc ? NumberWithCommas(
                                    e?.rowWiseColorStoneTotal.Pcs + e?.rowWiseMiscTotal.Pcs,
                                    0
                                  ) : NumberWithCommas(
                                    e?.rowWiseColorStoneTotal.Pcs,
                                    0
                                  )}
                              </p>
                            </div>
                            <div
                              className={`${style?.wid_20} text-end border-end `}
                            >
                              <p className={`fw-bold w-100 border-top `}></p>
                            </div>
                            <div className={`${style?.wid_20} text-end`}>
                              <p className={`fw-bold w-100 border-top `}>
                                {(e?.rowWiseColorStoneTotal.Amount !== 0 || e?.rowWiseMiscTotal.Amount !== 0) &&
                                  misc ? NumberWithCommas(
                                    e?.rowWiseColorStoneTotal.Amount + e?.rowWiseMiscTotal.Amount /
                                    json0Data?.CurrencyExchRate,
                                    2
                                  ) : NumberWithCommas(
                                    e?.rowWiseColorStoneTotal.Amount /
                                    json0Data?.CurrencyExchRate,
                                    2
                                  )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* JobWise Labour Total */}
                        <div
                          className={` lightGrey ${style?.labour} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div className={`col-6 text-end border-end `}>
                              <p className={`fw-bold w-100 border-top`}></p>
                            </div>
                            <div className={` col-6 text-end`}>
                              <p className={`fw-bold w-100 border-top`}>
                                {NumberWithCommas(
                                  (e?.MakingAmount + e?.SettingAmount) /
                                  json0Data?.CurrencyExchRate,
                                  2
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* JobWise Other Total */}
                        <div
                          className={` lightGrey ${style?.other} border-end d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div className={` col-6 border-end`}>
                              <p className={`w-100 border-top  fw-bold`}></p>
                            </div>
                            <div className={` col-6 text-end`}>
                              <p
                                className={`w-100 border-top fw-bold  fw-bold`}
                              >
                                {misc ? NumberWithCommas(
                                  e?.otherTotals / json0Data?.CurrencyExchRate,
                                  2
                                ) : NumberWithCommas(
                                  e?.otherTotals + e?.otherMiscAmount / json0Data?.CurrencyExchRate,
                                  2
                                )}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* JobWise Price Total */}
                        <div
                          className={` lightGrey fw-bold ${style?.price} d-flex flex-wrap`}
                        >
                          <div className="d-flex w-100">
                            <div className={`text-end w-100`}>
                              <p className={`w-100 border-top  fw-bold`}>
                                {NumberWithCommas(
                                  e?.UnitCost / json0Data?.CurrencyExchRate,
                                  2
                                )}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>


                    {/* Per Job Discount Row */}
                    {e?.discountDisplay !== 0 && (
                      <div className={`border-start ${style?.pbia_pcl3} border-end border-grey`}>
                        <div className="d-flex border-bottom border-top">
                          <div
                            className={`${style?.pad_1} fw-bold ${style?.srNo} border-end text-center`}
                          >
                            <p></p>
                          </div>
                          <div
                            className={`${style?.pad_1} fw-bold ${style?.design} border-end`}
                          >
                            <div className="d-grid h-100">
                              <p className="d-flex justify-content-center align-items-center"></p>
                            </div>
                          </div>
                          <div
                            className={` ${style?.diamond} border-end d-flex flex-wrap lightGrey`}
                          >
                            <div className="d-flex w-100 ">
                              <div className={`col-2  h-100`}>
                                <p></p>
                              </div>
                              <div className={`col-2  h-100`}>
                                <p></p>
                              </div>
                              <div className={`col-2 text-end  h-100`}>
                                <p></p>
                              </div>
                              <div className={`col-2 text-end  h-100 `}>
                                <p></p>
                              </div>
                              <div
                                className={`col-2 text-end border-end  h-100`}
                              >
                                <p className={``}></p>
                              </div>
                              <div className={`col-2 text-end  h-100`}>
                                <p className={` `}></p>
                              </div>
                            </div>
                          </div>
                          <div
                            className={` ${style?.metal} border-end d-flex flex-wrap lightGrey`}
                          >
                            <div className="d-flex w-100">
                              <div
                                className={`${style?.wid_20} border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                            </div>
                          </div>
                          <div
                            className={` ${style?.stone} border-end d-flex flex-wrap lightGrey`}
                          >
                            <div className="d-flex w-100">
                              <div
                                className={`${style?.wid_20} border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end border-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                              <div
                                className={`${style?.wid_20} text-end position-relative h-100`}
                              >
                                <p className={` `}></p>
                              </div>
                            </div>
                          </div>
                          <div
                            className={` ${style?.discounts} border-end d-flex flex-wrap lightGrey text-end w-100`}
                          >
                            <p className="fw-bold text-end">
                              Discount {discountDisplay || `${NumberWithCommas(e?.Discount, 2)} @ Total Amount`}
                            </p>
                          </div>
                          <div
                            className={` ${style?.discountsAmounts} border-end lightGrey text-end`}
                          >
                            <p className={` fw-bold`}>
                              {NumberWithCommas(
                                e?.DiscountAmt / json0Data?.CurrencyExchRate,
                                2
                              )}
                            </p>
                          </div>
                          <div
                            className={` fw-bold ${style?.price} d-flex flex-wrap lightGrey`}
                          >
                            <div className="d-flex w-100">
                              <div
                                className={`position-relative h-100 text-end w-100`}
                              >
                                <p>
                                  {NumberWithCommas(
                                    e?.TotalAmount /
                                    json0Data?.CurrencyExchRate,
                                    2
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Final Total Row */}
            <div className={`border-start ${style?.pbia_pcl3} border-end border-grey no_break ${style?.rowWisePad} ${style?.word_break}`}>
              <div className={`d-flex border-bottom lightGrey ${data?.find((e) => e?.DiscountAmt === 0) ? "border-top" : ""}`}>
                <div
                  className={`${style?.pad_1} fw-bold ${style?.total} text-center border-end d-flex align-items-center justify-content-center`}
                >
                  <p className="fw-bold">Total</p>
                </div>
                <div
                  className={` fw-bold ${style?.diamond} border-end d-flex flex-wrap`}
                >
                  <div className="d-flex w-100 ">
                    <div className={`col-2 border-end`}>
                      <p></p>
                    </div>
                    <div className={`col-2 text-end border-end`}>
                      <p></p>
                    </div>
                    <div
                      className={`col-2 text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p className="">
                        {NumberWithCommas(total?.diamondTotal?.Wt, 2)}
                      </p>
                    </div>
                    <div
                      className={`col-2 text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p className="">
                        {NumberWithCommas(total?.diamondTotal?.Pcs, 0)}
                      </p>
                    </div>
                    <div className={`col-2 text-end border-end`}>
                      <p></p>
                    </div>
                    <div
                      className={`col-2 text-end d-flex align-items-center justify-content-end`}
                    >
                      <p className="">
                        {NumberWithCommas(
                          total?.diamondTotal?.Amount /
                          json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={` fw-bold ${style?.metal} border-end d-flex flex-wrap`}
                >
                  <div className="d-flex w-100">
                    <div className={`${style?.wid_20} border-end`}>
                      <p></p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p>{NumberWithCommas(total?.metalTotal?.grossWt, 3)}</p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p>{NumberWithCommas(total?.metalTotal?.Weight + total?.findingTotal?.Wt, 3)}</p>
                    </div>
                    <div className={`${style?.wid_20} text-end border-end`}>
                      <p></p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end d-flex align-items-center justify-content-end`}
                    >
                      <p>
                        {NumberWithCommas(
                          (total?.metalTotal?.Amount + total?.findingTotal?.Amount) / json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={` fw-bold ${style?.stone} border-end d-flex flex-wrap`}
                >
                  <div className="d-flex w-100">
                    <div className={`${style?.wid_20} border-end`}>
                      <p></p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p>{misc ? NumberWithCommas(total?.colorStone?.Wt + total?.Misc?.Wt, 2) : NumberWithCommas(total?.colorStone?.Wt, 2)}</p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p>{misc ? total?.colorStone?.Pcs + total?.Misc?.Pcs : total?.colorStone?.Pcs}</p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end border-end d-flex align-items-center justify-content-end`}
                    >
                      <p></p>
                    </div>
                    <div
                      className={`${style?.wid_20} text-end d-flex align-items-center justify-content-end`}
                    >
                      <p>
                        {misc ? NumberWithCommas(
                          total?.colorStone?.Amount + total?.Misc?.Amount /
                          json0Data?.CurrencyExchRate,
                          2
                        ) : NumberWithCommas(
                          total?.colorStone?.Amount /
                          json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={` fw-bold ${style?.labour} border-end d-flex flex-wrap`}
                >
                  <div className="d-flex w-100">
                    <div
                      className={`${style?.pad_1} col-6 text-end border-end`}
                    >
                      <p></p>
                    </div>
                    <div
                      className={`${style?.pad_1} col-6 text-end d-flex align-items-center justify-content-end`}
                    >
                      <p>
                        {NumberWithCommas(
                          (total?.MakingAmount +
                            total?.DiaSettignAmount +
                            total?.clrStoneSettignAmount) /
                          json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={` fw-bold ${style?.other} border-end d-flex flex-wrap`}
                >
                  <div className="d-flex w-100">
                    <div className={`${style?.pad_1} col-6 border-end`}>
                      <p></p>
                    </div>
                    <div
                      className={`${style?.pad_1} col-6 text-end d-flex align-items-center justify-content-end`}
                    >
                      <p>
                        {misc ? NumberWithCommas(
                          total?.otherAmount / json0Data?.CurrencyExchRate,
                          2
                        ) : NumberWithCommas(
                          total?.otherAmount + total?.Misc?.Amount / json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className={`${style?.pad_1} fw-bold ${style?.price} d-flex flex-wrap`}
                >
                  <div className="d-flex w-100">
                    <div
                      className={`${style?.pad_1} text-end w-100 d-flex align-items-center justify-content-end`}
                    >
                      <p>
                        {NumberWithCommas(
                          total?.TotalAmount / json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Taxes & Total */}
            <div className={`${style?.pbia_pcl3} d-flex border-start border-end border-bottom border-grey no_break ${style?.rowWisePad} ${style?.word_break}`}>
              <div className={`${style?.pad_1}  ${style?.discount} text-end `}>
                <p className="">Total Discount</p>
                {taxes?.map((e, i) => {
                  return (
                    <p className="" key={i}>
                      {e?.name} @ {e?.per}
                    </p>
                  );
                })}
                {json0Data?.AddLess !== 0 && (
                  <p className="">{json0Data?.AddLess > 0 ? "Add" : "Less"}</p>
                )}
                <p className="">Grand Total </p>
              </div>
              <div
                className={`${style?.pad_1} ${style?.price} d-flex flex-wrap`}
              >
                <div className="d-flex w-100">
                  <div className={`${style?.pad_1} text-end w-100`}>
                    <p>
                      {NumberWithCommas(
                        total?.DiscountAmt / json0Data?.CurrencyExchRate,
                        2
                      )}
                    </p>
                    {taxes?.map((e, i) => {
                      return (
                        <p className="" key={i}>
                          {NumberWithCommas(
                            +e?.amount / json0Data?.CurrencyExchRate,
                            2
                          )}
                        </p>
                      );
                    })}
                    {json0Data?.AddLess !== 0 && (
                      <p className="">
                        {NumberWithCommas(
                          json0Data?.AddLess / json0Data?.CurrencyExchRate,
                          2
                        )}
                      </p>
                    )}
                    <p>{NumberWithCommas(total?.amountAfterDiscount, 2)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Instruction */}
            {plainText && (
              <div className={`${style?.intru_qrC} mt-1 ${style?.pbia_pcl3}`}>
                <div className={`fw-bold ${style?.instruct}`}>Terms & Condition:</div>
                <div className={`${style?.tb_fs_pclsINS}`}
                  dangerouslySetInnerHTML={{
                    __html: json0Data?.Declaration,
                  }}
                ></div>
              </div>
            )}

            {/* ===== Hidden Excel export table (not visible, not printed) ===== */}
            <div className="d-none">
              <ReactHTMLTableToExcel
                id="packinglist1s-xls-button"
                className="d-none"
                table="packinglist1s-table-to-xls"
                filename={`PackingList1S_${json0Data?.InvoiceNo}_${Date.now()}`}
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
  );
};

export default PackingList1S;