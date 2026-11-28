import React, { useEffect } from "react";
import "../../assets/css/prints/detailPrintMaterialSale.css";
import { useState } from "react";
import {
  NumberWithCommas,
  apiCall,
  checkMsg,
  fixedValues,
  formatAmount,
  handlePrint,
  isObjectEmpty,
} from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import { ToWords } from "to-words";

const PrintMaterialPurchase = ({ token, invoiceNo, printName, urls, evn, ApiVer, }) => {
  const [loader, setLoader] = useState(true);
  const [json0Data, setJson0Data] = useState({});
  const [msg, setMsg] = useState("");
  const [finalD, setFinalD] = useState({});
  const [custAddress, setCustAddress] = useState([]);
  const [taxAmont, setTaxAmount] = useState();
  const [extraTaxAmont, setExtraTaxAmount] = useState();
  const toWords = new ToWords();
  const [headFlag, setHeadFlag] = useState(true);
  const [labourFlag, setLabourFlag] = useState(true);
  const [isImageWorking, setIsImageWorking] = useState(true);
  const handleImageErrors = () => {
    setIsImageWorking(false);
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
            let address =
              data?.Data?.MaterialPurchasePrint_Json[0]?.Printlable?.split("\r\n");
            setCustAddress(address);
            console.log("data", data);

            setJson0Data(data?.Data?.MaterialPurchasePrint_Json[0]);
            const sortedItems = [...(data?.Data?.MaterialPurchasePrint_Json1 || [])].sort(
              (a, b) => parseFloat(a?.ItemId || 0) - parseFloat(b?.ItemId || 0)
            );
            setFinalD(sortedItems);
            setTaxAmount(data?.Data?.MaterialPurchasePrint_Json2[0]);
            setExtraTaxAmount(data?.Data?.MaterialPurchasePrint_Json3);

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
  }, []);

  const totalColrStonWeight = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const weight = parseFloat(item?.Weight);
    if (item?.ItemName === 'COLOR STONE') {
      return sum + (isNaN(weight) ? 0 : weight);
    }
    return sum;
  }, 0);

  const totalDiamondWeight = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const weight = parseFloat(item?.Weight);
    if (item?.ItemName === 'DIAMOND') {
      return sum + (isNaN(weight) ? 0 : weight);
    }
    return sum;
  }, 0);

  const diamondAndClrStonWeight = totalDiamondWeight + totalColrStonWeight;

  const remainingWeight = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const weight = parseFloat(item?.Weight);
    if (item?.ItemName !== 'DIAMOND' && item?.ItemName !== 'COLOR STONE') {
      return sum + (isNaN(weight) ? 0 : weight);
    }
    return sum;
  }, 0);

  const totalMetalWeight = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const weight = parseFloat(item?.Weight);
    if (item?.ItemName === 'METAL') {
      return sum + (isNaN(weight) ? 0 : weight);
    }
    return sum;
  }, 0);

  const totalPieces = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const pieces = parseFloat(item?.Pieces);
    return sum + (isNaN(pieces) ? 0 : pieces);
  }, 0);
  const totalLabourAmt = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const labourAmt = parseFloat(item?.LabourAmount);
    return sum + (isNaN(labourAmt) ? 0 : labourAmt);
  }, 0);

  const totalAmount = (Array.isArray(finalD) ? finalD : []).reduce((sum, item) => {
    const Amount = parseFloat(item?.Amount);
    return sum + (isNaN(Amount) ? 0 : Amount);
  }, 0);

  const totalEtraTaxAmount = (Array.isArray(extraTaxAmont) ? extraTaxAmont : []).reduce((sum, item) => {
    const amount = parseFloat(item?.TaxAmount);
    return sum + (isNaN(amount) ? 0 : amount);
  }, 0);

  // const getDueDate = (entryDateStr, orderDue) => {
  //   const date = new Date(entryDateStr);
  //   date.setDate(date.getDate() + orderDue);
  //   return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  // };
  // const DueDate = getDueDate(json0Data?.EntryDate, json0Data?.OrderDue)
  const GrandTotal = totalAmount + totalEtraTaxAmount + taxAmont?.tax1Amount + taxAmont?.tax2Amount + taxAmont?.tax3Amount;;

  // console.log("taxAmont", taxAmont);
  // console.log("extraTaxAmont", extraTaxAmont);
  console.log("finalD", finalD);
  // console.log("json0Data", json0Data);

  /** ---------- Column widths (always add up to 100%) ---------- */
  // With Labour: 4+24+16+5+9+9+7+8+7+11 = 100
  // Without Labour: 4+28+20+6+10+10+9+13 = 100
  const W = labourFlag
    ? { sr: 4, desc: 24, rem: 16, pcs: 5, wt: 9, rate: 9, lrate: 7, lamt: 8, disc: 7, amt: 11 }
    : { sr: 4, desc: 28, rem: 20, pcs: 6, wt: 10, rate: 10, lrate: 0, lamt: 0, disc: 9, amt: 13 };

  const labourGroupW = W.lrate + W.lamt;
  const totalLabelW = W.sr + W.desc + W.rem;

  // same style for header / body / total => borders always align
  const cs = (w, extra = {}) => ({
    width: `${w}%`,
    boxSizing: "border-box",
    flex: "none",
    padding: "5px",
    ...extra,
  });
  const center = { alignContent: "center" };



  const getShapeWisePureWeight = (data) => {
    // Handle array or object input
    const records = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
        ? data.data
        : [];

    const metalData = records.filter(
      item => item.ItemName === "METAL" || item.ItemName === "FINDING"|| item.ItemName === "MOUNT"
    );

    const result = Object.values(
      metalData.reduce((acc, item) => {
        const shape = item.shape;

        const pureWt =
          (Number(item.Weight || 0) * Number(item.Tunch + item?.Wastage || 0)) / 100;

        if (!acc[shape]) {
          acc[shape] = {
            shape,
            pureWt: 0
          };
        }

        acc[shape].pureWt += pureWt;

        return acc;
      }, {})
    );

    return result.map(item => ({
      ...item,
      pureWt: Number(item.pureWt.toFixed(3))
    }));
  };

  const MetalPureWeight = getShapeWisePureWeight(finalD);




  return (
    <>
      {loader ? (
        <Loader />
      ) : msg === "" ? (
        <>
          <div className=" flex" style={{ justifyContent: "flex-end" }}>
            <div className=" flex items-center justify-end spfnthead head_Chkbx">
              <input
                type="checkbox"
                id="Labour"
                className="mx-1"
                checked={labourFlag}
                onChange={() => setLabourFlag(!labourFlag)}
              />
              <label htmlFor="Labour" className="me-3 user-select-none">Labour</label>
            </div>
            <div className=" flex items-center justify-end spfnthead head_Chkbx">
              <input
                type="checkbox"
                id="Header"
                className="mx-1"
                checked={headFlag}
                onChange={() => setHeadFlag(!headFlag)}
              />
              <label htmlFor="Header" className="me-3 user-select-none">Header</label>
            </div>
            <div className="prnt_btn">
              <input
                type="button"
                className="btn_white blue mt-0"
                value="Print"
                onClick={(e) => handlePrint(e)}
              />
            </div>
          </div>
          <div className="w-full flex items-center justify-center">
            <div className="container_inv2">
              {/** Header */}
              <div className="headlineJL w-100 p-2">
                <b style={{ fontSize: "20px" }}>
                  {json0Data?.PrintHeadLbl}
                </b>
              </div>
              {headFlag && (
                <div className="disflx justify-content-between" style={{ marginBottom: "10px" }}>
                  <div className="spfnthead" style={{ paddingLeft: "5px" }}>
                    <div className="spfntBld" style={{ fontSize: "15px" }}>{json0Data?.CompanyFullName}</div>
                    <div className="">{json0Data?.CompanyAddress}</div>
                    <div className="">{json0Data?.CompanyAddress2}</div>
                    <div className="">{json0Data?.CompanyCity} - {json0Data?.CompanyPinCode}, {json0Data?.CompanyState}({json0Data?.CompanyCountry})</div>
                    <div className="">T {json0Data?.CompanyTellNo} {json0Data?.CompanyTollFreeNo !== "" && `| TOLL FREE ${json0Data?.CompanyTollFreeNo}`}</div>
                    <div className="">{json0Data?.CompanyEmail} {json0Data?.CompanyWebsite}</div>
                    <div className="">{json0Data?.Company_VAT_GST}-{json0Data?.Company_VAT_GST_No} | {json0Data?.Company_CST_STATE}-{json0Data?.Company_CST_STATE_No} | PAN-{json0Data?.ComPanCard}</div>
                  </div>

                  {typeof json0Data?.PrintLogo === 'string' && json0Data.PrintLogo.trim() !== '' && (
                    <div>
                      <img
                        src={json0Data.PrintLogo}
                        alt="#companylogo"
                        className="cmpnyLogo"
                        onError={handleImageErrors}
                      />
                    </div>
                  )}

                </div>
              )}
              <div className="disflx brbxAll">
                <div className="w1_inv2 spTpMrgHD spfnthead ">
                  <div style={{ display: "flex" }}>
                    <div className="spfntBld">From,</div>
                    <div className="spfntsZ spfntBld" style={{ paddingLeft: "4px" }}>{json0Data?.customerfirmname}</div>
                  </div>
                  <div style={{ marginLeft: "37px" }}>
                    <div>{json0Data?.customerAddress1}</div>
                    <div>{json0Data?.customermobileno}</div>
                  </div>
                </div>
                <div className="w2_inv2">

                </div>
                <div className="w30_inv2 spTpMrgHD spfnthead">
                  <div className="disflx">
                    <div className="wdthHd spfntBld">
                      VOUCHER</div>
                    <div className="wdthHd1">{json0Data?.InvoiceNo}</div>
                  </div>
                  <div className="disflx">
                    <div className="wdthHd spfntBld">DATE</div>
                    <div className="wdthHd1">{json0Data?.EntryDate}</div>
                  </div>
                  <div className="disflx">
                    <div className="wdthHd spfntBld">CODE</div>
                    <div className="wdthHd1 spfntBld">{json0Data?.Customercode}</div>
                  </div>
                </div>
              </div>

              {/** Table Header */}
              <div className="disflx spbrlFt brBtom brTpm spfntbH" style={{ marginTop: "2px" }}>
                <div className="spfntBld spbrRht spfntCen" style={cs(W.sr, center)}>SR#</div>
                <div className="spfntBld spbrRht" style={cs(W.desc, center)}>DESCRIPTION</div>
                <div className="spfntBld spbrRht" style={cs(W.rem, center)}>REMARKS</div>
                <div className="spfntBld spbrRht spfnted" style={cs(W.pcs, center)}>PCS</div>
                <div className="spbrRht spfntBld spfnted" style={cs(W.wt, center)}>WEIGHT</div>
                <div className="spfntBld spbrRht spfnted" style={cs(W.rate, center)}>RATE</div>

                {/* Labour group (Rate + Amount) - only when labourFlag is true */}
                {labourFlag && (
                  <div
                    className="spfntBld"
                    style={{
                      width: `${labourGroupW}%`,
                      boxSizing: "border-box",
                      flex: "none",
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div
                      className="brBtom spfntCen spbrRht"
                      style={{ padding: "2px 4px", boxSizing: "border-box" }}
                    >
                      LABOUR
                    </div>
                    <div style={{ display: "flex", flex: 1 }}>
                      <div
                        className="spbrRht spfntCen"
                        style={{
                          width: `${(W.lrate / labourGroupW) * 100}%`,
                          boxSizing: "border-box",
                          padding: "3px 4px",
                        }}
                      >
                        RATE
                      </div>
                      <div
                        className="spbrRht spfntCen"
                        style={{
                          width: `${(W.lamt / labourGroupW) * 100}%`,
                          boxSizing: "border-box",
                          padding: "3px 4px",
                        }}
                      >
                        AMOUNT
                      </div>
                    </div>
                  </div>
                )}

                <div className="spfntBld spbrRht spfnted" style={cs(W.disc, center)}>DISCOUNT</div>
                <div className="spfntBld spbrRht spfnted" style={cs(W.amt, center)}>AMOUNT</div>
              </div>

              {/** table Body */}
              {finalD?.map((e, i) => {
                return (
                  <div key={i} className="disflx spbrlFt brBtom spfntbH">
                    <div className="spbrRht spfntCen" style={cs(W.sr, center)}>{i + 1}</div>
                    <div className="spbrRht" style={cs(W.desc, { ...center, wordBreak: "break-word" })}>
                      {e?.ItemName === "DIAMOND"
                        ? `DIAMOND:${e?.IsSolGem == 1 ? "S:" : ""}${e?.LotNo}${e?.LotNo ? '/' : ''}${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${e?.size}`
                        : e?.ItemName === "COLOR STONE"
                          ? `CS:${e?.IsSolGem == 1 ? "G:" : ""}${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${e?.size}`
                          : e?.ItemName === "METAL"
                            ? `METAL:${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${formatAmount(e?.Tunch + e?.Wastage, 3)}`
                            : e?.ItemName === "MISC"
                              ? `MISC:${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${e?.size}`
                              : e?.ItemName === "FINDING"
                                ? `FINDING:${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${e?.size}${formatAmount(e?.Tunch + e?.Wastage, 3)}`
                                : e?.ItemName === "ALLOY"
                                  ? `ALLOY:${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${e?.size}`
                                  : e?.ItemName === "MOUNT"
                                    ? `MOUNT:${e?.shape}${e?.shape ? '/' : ''}${e?.quality}${e?.quality ? '/' : ''}${e?.color}${e?.color ? '/' : ''}${formatAmount(e?.Tunch + e?.Wastage, 3)}`
                                    : ""
                      }
                    </div>

                    <div className="spbrRht" style={cs(W.rem, { ...center, wordBreak: "break-word" })}>
                      {["mount"].includes(e?.ItemName?.toLowerCase())
                        ? [e?.MountCategory, e?.MaterialRemark].filter(v => v && v.trim() !== "").join(' / ')
                        : ["finding"].includes(e?.ItemName?.toLowerCase())
                          ? [
                            e?.FindingType && e?.FindingAccessories
                              ? `${e?.FindingType}(${e?.FindingAccessories})`
                              : (e?.FindingType || e?.FindingAccessories),
                            e?.MaterialRemark
                          ].filter(v => v && v.trim() !== "").join(' / ')
                          : e?.MaterialRemark || ""}
                    </div>
                    <div className="spbrRht spfnted" style={cs(W.pcs, center)}>{e?.Pieces === "" ? "-" : e?.Pieces}</div>
                    <div className="spbrRht spfnted" style={cs(W.wt, center)}>{fixedValues(e?.Weight === "" ? "-" : e?.Weight, 3)}</div>
                    <div className="spfnted spbrRht" style={cs(W.rate, center)}>{formatAmount(e?.Rate === "" ? "-" : e?.Rate, 2)}</div>

                    {/* Labour Rate + Amount - only when labourFlag is true */}
                    {labourFlag && (
                      <>
                        <div className="spbrRht spfnted" style={cs(W.lrate, center)}>{formatAmount(e?.LabourRate, 2)}</div>
                        {/* TODO: put your labour amount field here when available e.g. formatAmount(e?.LabourTotalAmount, 2) */}
                        <div className="spbrRht spfnted" style={cs(W.lamt, center)}>{formatAmount(e?.LabourAmount, 2)}</div>
                      </>
                    )}

                    <div className="spfnted spbrRht" style={cs(W.disc, center)}>{formatAmount(e?.Discount === "" ? "-" : e?.Discount, 2)}</div>
                    <div className="spfnted spbrRht" style={cs(W.amt, center)}>{formatAmount(e?.Amount === "" ? "-" : e?.Amount, 2)}</div>
                  </div>
                )
              })}

              {/** Table Total */}
              <div className="disflx spbrlFt brBtom spfntbH">
                <div
                  className="spbrRht spfntBld"
                  style={cs(totalLabelW, { ...center, fontSize: "20px", paddingLeft: "8px" })}
                >
                  <b>TOTAL</b>
                </div>
                <div className="spbrRht spfnted spfntBld" style={cs(W.pcs, center)}><b>{totalPieces}</b></div>
                <div className="spfnted spfntBld spbrRht spbrWord" style={cs(W.wt, center)}>
                  <b>
                    {diamondAndClrStonWeight !== 0 && `${fixedValues(diamondAndClrStonWeight, 3)} ctw`} <br />
                    {remainingWeight !== 0 && `${fixedValues(remainingWeight, 3)} gm`}
                  </b>
                </div>
                <div className="spfnted spbrRht" style={cs(W.rate, center)}></div>

                {labourFlag && (
                  <>
                    <div className="spfnted spbrRht" style={cs(W.lrate, center)}></div>
                    <div className="spfnted spbrRht" style={cs(W.lamt, center)}>{formatAmount(totalLabourAmt, 2)}</div>
                  </>
                )}

                <div className="spfnted spbrRht" style={cs(W.disc, center)}></div>
                <div className="spfnted spfntBld spbrRht" style={cs(W.amt, center)}><b>{formatAmount(totalAmount, 2)}</b></div>
              </div>

              {/** Total */}
              <div className="sprmrk disflx spbgClr brbxAll" style={{ alignItems: "flex-start" }}>
                <div className="sptxtVcen">

                  {MetalPureWeight?.map((e, i) => (
                    <div key={i}>
                      Fine {e?.shape} : <b>{fixedValues(e?.pureWt, 3)} gm</b>
                    </div>
                  ))}

                </div>
                <div className="spfntBld sptxtVcen">TOTAL IN  <span dangerouslySetInnerHTML={{ __html: json0Data?.CurrSymbol }}></span> : {NumberWithCommas(GrandTotal, 2)}</div>
              </div>
              <div className="sprmrk brbxAll spfnted">
                <div className="spfntBld">TOTAL IN <span dangerouslySetInnerHTML={{ __html: json0Data?.CurrSymbol }}></span>  : {NumberWithCommas(GrandTotal, 2)}</div>
              </div>

              {/** Instuction */}
              <div className="brbxAll spinst">
                **We hereby confirm that we have received the above goods in good condition and order.
              </div>

              {/** Signature */}
              <div className="disflx brbxAll spfntCen spfntbH" style={{ marginTop: "24px" }}>
                <div className="spbnkdtl1 spbrRht">
                  <div className="disflx w-100 align-items-center text-center">
                    <div className="w-100 text-center">Authorised,&nbsp;<b>{json0Data?.customerfirmname}</b></div>
                  </div>
                </div>
                <div className="spbnkdtl1">
                  <div className="disflx w-100">
                    <div className="w-100 text-center">Authorised,&nbsp;<b>{json0Data?.CompanyFullName}</b></div>
                  </div>
                </div>
              </div>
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

export default PrintMaterialPurchase;