import React, { useEffect, useState } from "react";
import "../../assets/css/bagprint/print4.css";
import BarcodeGenerator from "../../components/BarcodeGenerator";
import { useLocation } from "react-router-dom";
import queryString from "query-string";
import Loader from "../../components/Loader";
import { GetData } from "../../GlobalFunctions/GetData";
import { handlePrint } from "../../GlobalFunctions/HandlePrint";
import { handleImageError } from "../../GlobalFunctions/HandleImageError";
import { organizeData } from "../../GlobalFunctions/OrganizeBagPrintData";
import { checkInstruction, fixedValues } from "../../GlobalFunctions";
import { GetUniquejob } from "../../GlobalFunctions/GetUniqueJob";

const DEPT_ROWS = ["GRD.", "FIL.", "PPL.", "SET.", "ASM.", "FPL.", "PLT.", "ENM.", "F.G."];

const BagPrint4 = ({ queries, headers }) => {
  const [data, setData] = useState([]);
  console.log("data: ", data);
  const location = useLocation();
  const queryParams = queryString.parse(location.search);
  const resultString = GetUniquejob(queryParams?.str_srjobno);
  const [quoteflag, setQuoteflag] = useState("");
  useEffect(() => {
    if (Object.keys(queryParams)?.length !== 0) {
      atob(queryParams?.imagepath);
    }
    const fetchData = async () => {
      try {
        const responseData = [];
        const objs = {
          jobno: resultString,
          custid: queries.custid,
          printname: queries.printname,
          appuserid: queries.appuserid,
          url: queries.url,
          headers: headers,
        };
        const allDatas = await GetData(objs);
        let datas = organizeData(allDatas?.rd, allDatas?.rd1);
        // eslint-disable-next-line array-callback-return
        datas?.map((a) => {
          let chunkData = [];
          let chunkSize = 15;
          let length = 0;
          let clr = {
            Shapename: "TOTAL",
            Sizename: "C TOTAL",
            ActualPcs: 0,
            ActualWeight: 0,
            MasterManagement_DiamondStoneTypeid: 4,
          };
          let dia = {
            Shapename: "TOTAL",
            Sizename: "D TOTAL",
            ActualPcs: 0,
            ActualWeight: 0,
            MasterManagement_DiamondStoneTypeid: 3,
          };
          let misc = {
            Shapename: "MISC TOTAL",
            Sizename: "MISC TOTAL",
            ActualPcs: 0,
            ActualWeight: 0,
            MasterManagement_DiamondStoneTypeid: 7,
          };
          let f = {
            Shapename: "TOTAL",
            Sizename: "F TOTAL",
            ActualPcs: 0,
            ActualWeight: 0,
            MasterManagement_DiamondStoneTypeid: 5,
          };
          let tc = {
            Shapename: "",
            Shapecode: "",
            ConcatedFullShapeQualityColorName: "",
            ConcatedFullShapeQualityColorCode: "",
            MasterManagement_DiamondStoneTypeid: 6,
          };

          let diaArr = [];
          let clsArr = [];
          let miscArr = [];
          let fArr = [];
          // eslint-disable-next-line array-callback-return
          a?.rd1?.map((e, i) => {
            if (e?.ConcatedFullShapeQualityColorCode !== "- - - ") {
              length++;
            }
            if (e?.MasterManagement_DiamondStoneTypeid === 3) {
              dia.ActualPcs = dia.ActualPcs + e.ActualPcs;
              dia.ActualWeight = dia.ActualWeight + e.ActualWeight;
              diaArr?.push(e);
            } else if (e?.MasterManagement_DiamondStoneTypeid === 4) {
              clr.ActualPcs = clr.ActualPcs + e.ActualPcs;
              clr.ActualWeight = clr.ActualWeight + e.ActualWeight;
              clsArr?.push(e);
            } else if (e?.MasterManagement_DiamondStoneTypeid === 5) {
              f.ActualPcs = f.ActualPcs + e.ActualPcs;
              f.ActualWeight = f.ActualWeight + e.ActualWeight;
              fArr?.push(e);
            } else if (e?.MasterManagement_DiamondStoneTypeid === 7) {
              misc.ActualPcs = misc.ActualPcs + e.ActualPcs;
              misc.ActualWeight = misc.ActualWeight + e.ActualWeight;
              miscArr?.push(e);
            }
          });

          dia.ActualPcs = +dia.ActualPcs?.toFixed(3);
          dia.ActualWeight = +dia.ActualWeight?.toFixed(3);
          clr.ActualPcs = +clr.ActualPcs?.toFixed(3);
          clr.ActualWeight = +clr.ActualWeight?.toFixed(3);
          misc.ActualPcs = +misc.ActualPcs?.toFixed(3);
          misc.ActualWeight = +misc.ActualWeight?.toFixed(3);
          f.ActualPcs = +f.ActualPcs?.toFixed(3);
          f.ActualWeight = +f.ActualWeight?.toFixed(3);

          let blankArr = a?.rd1?.filter((e, i) => e?.MasterManagement_DiamondStoneTypeid !== 0);

          let blankArr1 = [];

          if (diaArr?.length > 0) {
            blankArr1 = blankArr1?.concat(diaArr);
          }
          if (clsArr?.length > 0) {
            blankArr1 = blankArr1?.concat(clsArr);
          }
          if (miscArr?.length > 0) {
            blankArr1 = blankArr1?.concat(miscArr);
          }
          if (fArr?.length > 0) {
            blankArr1 = blankArr1?.concat(fArr);
          }

          a.rd1 = blankArr;
          let obj = { ...a };
          if (obj?.rd?.length > 0) {
            obj.rd.instructionData = (
              a?.rd["officeuse"] +
              a?.rd?.custInstruction +
              a?.rd["ProductInstruction"]
            )?.substring(0, 113);
          }
          let imagePath = queryParams?.imagepath;
          imagePath = atob(queryParams?.imagepath);
          let img = imagePath + a?.rd?.ThumbImagePath;
          tc.ConcatedFullShapeQualityColorName =
            (a?.rd?.MetalType == null ? "NA" : a?.rd?.MetalType) +
            " " +
            (a?.rd?.MetalColorCo == null ? "NA" : a?.rd?.MetalColorCo);
          tc.ConcatedFullShapeQualityColorCode =
            (a?.rd?.MetalType == null ? "NA" : a?.rd?.MetalType) +
            " " +
            (a?.rd?.MetalColorCo == null ? "NA" : a?.rd?.MetalColorCo);
          blankArr1.unshift(tc);

          for (let i = 0; i < blankArr1?.length; i += chunkSize) {
            const chunks = blankArr1?.slice(i, i + chunkSize);
            let len = 15 - blankArr1?.slice(i, i + chunkSize)?.length;
            chunkData.push({ data: chunks, length: len });
          }

          responseData.push({
            data: obj.rd,
            additional: {
              length: length,
              clr: clr,
              dia: dia,
              f: f,
              img: img,
              misc: misc,
              pages: chunkData,
            },
          });
        });
        setData(responseData);
      } catch (error) {
        console.log(error);
      }
    };
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (data.length !== 0) {
      setTimeout(() => {
        window.print();
      }, 5000);
    }
  }, [data]);

  const handleQuotationCheckbox = () => {
    if (quoteflag) {
      setQuoteflag(false);
    } else {
      setQuoteflag(true);
    }
  };

  /* ---------------------------- helpers ---------------------------- */
  const fmtWt = (elem) =>
    elem?.MasterManagement_DiamondStoneTypeid === 3
      ? elem?.ActualWeight?.toFixed(3)
      : elem?.ActualWeight?.toFixed(2);

  const getStampText = (e) => {
    const st = e?.data?.stamping || e?.data?.Ustamping;
    return [
      st && ` ${st.slice(0, 100)}`,
      e?.data?.IsDiamondPcs && ` ${"DPcs"}`,
      e?.data?.IsDiamondWt && ` ${"DWt"}`,
      e?.data?.Certificate && ` ${e?.data?.Certificate.slice(0, 12)}`,
      e?.data?.ishallmark == 1 && "HUID",
    ]
      .filter(Boolean)
      .join(", ");
  };

  const renderTitle = (e) => (
    <div className="title4A jobDiaGold4A border_bottom4A">
      <div className="jobDiaGoldText4A ps-1">{e?.data?.serialjobno}</div>
      <div className="jobDiaGoldText4A">{e?.data?.Designcode}</div>
      <div className="jobDiaGoldText4A border_right4A pe-1" style={{ paddingRight: "2px" }}>
        {e?.data?.MetalType} {e?.data?.MetalColorCo}
      </div>
    </div>
  );

  const renderRecordRow = (elem, index, e) => {
    const typeId = elem?.MasterManagement_DiamondStoneTypeid;
    const isWide = typeId === 5 || typeId === 6;
    return (
      <div className="record_line_4A border_bottom4A" key={index}>
        {isWide ? (
          <div className="code4A border_right4A code4A_text code4A_wide">
            
            {elem?.ConcatedFullShapeQualityColorCode}
          </div>
        ) : (
          <>
            <div className="code4A border_right4A code4A_text">
              {elem?.ConcatedFullShapeQualityColorCode}
            </div>
            <div className="size4AS border_right4A code4A_text">{elem?.Sizename}</div>
          </>
        )}
        <div className="pcs4A border_right4A code4A_text">{elem?.ActualPcs}</div>
        <div className="wt4A border_right4A code4A_text">{fmtWt(elem)}</div>
        <div className="pcs4A border_right4A code4A_text">
          {elem?.IssuePcs === 0 ? "" : elem?.IssuePcs}
        </div>
        <div className="wt4A border_right4A code4A_text">
          {elem?.IssueWeight === 0 ? "" : elem?.IssueWeight?.toFixed(3)}
        </div>
      </div>
    );
  };

  const renderEmptyRow = (index) => (
    <div className="record_line_4A border_bottom4A" key={"empty" + index}>
      <div className="code4A border_right4A code4A_text"></div>
      <div className="size4AS border_right4A code4A_text"></div>
      <div className="pcs4A border_right4A code4A_text"></div>
      <div className="wt4A border_right4A code4A_text"></div>
      <div className="pcs4A border_right4A code4A_text"></div>
      <div className="wt4A border_right4A code4A_text"></div>
    </div>
  );

  const renderFrontCard = (e, rows, emptyCount, key) => (
    <div className="container4A container4AA" key={key}>
      <div className="print4Apart_1 print4apart_1">
        <div className="part_1_4A">
          {renderTitle(e)}
          <div className="height_border_31_4A border_bottom4A">
            <div className="cust4A border_right4A">
              <div className="custText4A">CUST.</div>
              <div className="custTextRes4A ">{e?.data?.CustomerCode}</div>
            </div>
            <div className="ordDt4A border_right4A">
              <div className="custText4A">ORD.DT.</div>
              <div
                className="custTextRes4A"
                style={{ fontSize: `${e?.data?.orderDatef?.length > 7 ? "7pt" : "9pt"}` }}
              >
                {e?.data?.orderDatef ?? ""}
              </div>
            </div>
            <div className="delDt4A border_right4A">
              <div className="custText4A">DEL.DT.</div>
              <div
                className="custTextRes4A"
                style={{ fontSize: `${e?.data?.promiseDatef?.length > 7 ? "7pt" : "9pt"}` }}
              >
                {e?.data?.promiseDatef ?? ""}
              </div>
            </div>
            <div className="size4A border_right4A size4AA">
              <div className="custText4A">SIZE</div>
              <div
                className="custTextRes4A"
                style={{ fontSize: `${e?.data?.Size?.length > 5 ? "6pt" : "9pt"}` }}
              >
                {e?.data?.Size?.length > 0 ? e?.data?.Size : "NA"}
              </div>
            </div>
          </div>
          <div className="title4A border_bottom4A d_flex4A">
            <div className="code4A border_right4A code4A_text d-flex align-items-center">CODE</div>
            <div className="size4AS border_right4A code4A_text d-flex align-items-center">SIZE</div>
            <div className="pcs4A border_right4A code4A_text d-flex align-items-center" style={{padding: 0}}>PCS</div>
            <div className="wt4A border_right4A code4A_text d-flex align-items-center">WT</div>
            <div className="pcs4A border_right4A code4A_text d-flex align-items-center" style={{padding: 0}}>PCS</div>
            <div className="wt4A border_right4A code4A_text d-flex align-items-center">WT</div>
          </div>
          <div className="record_line_1">
            {rows?.map((elem, index) => renderRecordRow(elem, index, e))}
            {emptyCount !== 0 && Array.from({ length: emptyCount }, (_, index) => renderEmptyRow(index))}
          </div>
        </div>
        <div className="part_2_4A">
          <div className="img_sec_4A" style={{ height: "100px", width: "100%", boxSizing: "border-box" }}>
            <img
              src={e?.data?.DesignImage !== "" ? e?.data?.DesignImage : require("../../assets/img/default.jpg")}
              alt=""
              onError={(e) => handleImageError(e)}
              loading="eager"
              style={{ height: "100%", width: "100%", objectFit: "contain" }}
            />
          </div>
          <div className="barcode_sticker_4A border-black border-top">
            <div className="barcodeText4A">
              <div className="BARCODE_TEXT_4A border_right4A">
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">DIAMOND</div>
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">
                  {e?.additional?.dia?.ActualPcs}/{e?.additional?.dia?.ActualWeight?.toFixed(3)}
                </div>
                <div className="diamond_custom_4A border_bottom4A" style={{display: "flex",alignItems: "center",justifyContent:"center"}} >
                {  quoteflag && (
              <span className="quotationNo">{e?.data?.Quotation_SKUNo}</span>
            )}
                </div>
              </div>
              <div className="BARCODE_TEXT_4A border_right4A">
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">CS</div>
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">
                  {e?.additional?.clr?.ActualPcs}/{fixedValues(e?.additional?.clr?.ActualWeight, 2)}
                </div>
                <div className="diamond_custom_4A border_bottom4A"></div>
              </div>
              <div className="BARCODE_TEXT_4A border_right4A">
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">METAL</div>
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">
                  {fixedValues(e?.data?.ActualGrossweight, 3)}
                </div>
                <div className="diamond_custom_4A "></div>
              </div>
              <div className="BARCODE_TEXT_4A border_right4A" style={{ borderTop: "1px solid" }}>
                <div className="diamond_4A border_bottom4A diamond_text_4A dflex4Ak">
                  {e?.data?.ComponentCount?.length > 0 ? <div>PARTS : {e?.data?.ComponentCount}</div> : ""}
                </div>
              </div>
            </div>
            <div className="barcode_img_4A">
              <BarcodeGenerator data={e?.data?.serialjobno} />
            </div>
          </div>
        </div>
        <div className="part_3_4A">
          <div
            className="cast_ins"
            style={{ display: "flex", justifyContent: "flex-start", alignItems: "flex-start" }}
          >
            <div style={{ height: "38px", whiteSpace: "nowrap" }}>CAST INS.:</div>
            <div className="red_4A" style={{ flex: 1, height: "38px", wordBreak: "break-word" }}>
              {checkInstruction(e?.data?.officeuse)}{" "}
              {e?.data?.ProductInstruction?.length > 0
                ? checkInstruction(e?.data?.ProductInstruction)
                : checkInstruction(e?.data?.QuoteRemark)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDeptRow = (label) => (
    <div className="part_3_container_4A_record border_bottom4A" key={label}>
      <div className=" dept_4A border_right4A d-flex align-items-center px-1">{label}</div>
      <div className="issue_4A border_right4A"></div>
      <div className="receive_4A border_right4A"></div>
      <div className="scrap_4A border_right4A"></div>
      <div className="pcs_4A border_right4A"></div>
      <div className="worker_4A border_right_4A"></div>
    </div>
  );

  const renderBackCard = (e, key) => (
    <div className="container4A container4AA" key={key}>
      <div className="print4Apart_1 print4apart_1">
        <div className="part_1_container_4A container_print4Apart_1">
          <div className="title4A jobDiaGold4A border_bottom4A">
            <div className="jobDiaGoldText4A ps-1">{e?.data?.serialjobno}</div>
            <div className="jobDiaGoldText4A">{e?.data?.Designcode}</div>
            <div className="jobDiaGoldText4A border_right4A pe-1">
              {e?.data?.MetalType} {e?.data?.MetalColorCo}
            </div>
          </div>
          <div className="priority4A border_bottom4A">
            <div className="border_right4A priority_text_4A priority_sec_4A ">PRIORITY</div>
            <div className="border_right4A priority_text_4A loc4A ">LOC.</div>
            <div className="border_right4A priority_text_4A qc4A ">Q.C.</div>
          </div>
          <div className="sales_rep_4A border_bottom4A">
            <div className="priority_sec_4A border_right4A">
              <div className="sales_Rep_text_4A" style={{ paddingTop: "3px" }}>SALES REP.</div>
              <div className="sales_Rep_letter_4A">{e?.data?.SalesrepCode}</div>
            </div>
            <div className=" border_right4A  loc4A ">
              <div className="sales_Rep_text_4A" style={{ paddingTop: "3px" }}>FROSTING</div>
              <div className="sales_Rep_letter_4A">
                {e?.data?.MetalFrosting?.length > 0 ? e?.data?.MetalFrosting : "No"}
              </div>
            </div>
            <div className=" border_right4A  qc4A ">
              <div className="sales_Rep_text_4A" style={{ paddingTop: "3px" }}>ENAMELING</div>
              <div className="sales_Rep_letter_4A" style={{ lineHeight: "7px" }}>
                {e?.data?.Enamelling}
              </div>
            </div>
          </div>
          <div className="lab_self_4A border_bottom4A">
            <div className="priority_sec_4A border_right4A d_flex_4a" style={{ height: "23.5pt" }}>
              <div className="sales_Rep_text_4A sales_Rep_text_4A_2" style={{ height: "11pt", fontSize: "9px" }}>
                LAB {e?.data?.MasterManagement_labname}
              </div>
              <div
                className="sales_Rep_letter_4A sales_Rep_text_4A_2 start_center_4A"
                style={{ height: "11pt", lineHeight: "6px" }}
              >
                {e?.data?.PO !== "" && e?.data?.PO !== "-" && `PO ${e?.data?.PO}`}
              </div>
            </div>
            <div className=" border_right4A  loc4A d_flex_4a " style={{ height: "23.5pt" }}>
              <div className="sales_Rep_text_4A" style={{ height: "11pt" }}>SNAP</div>
              <div className="sales_Rep_letter_4A start_center_4A" style={{ height: "11pt", lineHeight: "6px" }}>
                {e?.data?.MasterManagement_ProductImageType}
              </div>
            </div>
            <div className=" border_right4A  qc4A d_flex_4a " style={{ height: "23.5pt" }}>
              <div className="sales_Rep_text_4A" style={{ height: "11pt" }}>MAKETYPE</div>
              <div className="sales_Rep_letter_4A start_center_4A" style={{ height: "11pt", lineHeight: "6px" }}>
                {e?.data?.mastermanagement_maketypename}
              </div>
            </div>
          </div>
          <div className="priority4A border_bottom4A">
            <div className="border_right4A priority_text_4A priority_sec_4A center_4A_d">TR NO.</div>
            <div className="border_right4A priority_text_4A loc4A center_4A_d">TR NO.</div>
            <div className="border_right4A priority_text_4A qc4A center_4A_d">TR NO.</div>
          </div>
          <div className="priority4A border_bottom4A">
            <div className="border_right4A priority_text_4A priority_sec_4A center_4A_d">TR WT</div>
            <div className="border_right4A priority_text_4A loc4A center_4A_d">TR WT</div>
            <div className="border_right4A priority_text_4A qc4A center_4A_d">TR WT</div>
          </div>
        </div>
        <div className="part_2_container_4A container_print4Apart_1">
          <div
            className="img_sec_container_4A border-bottom border-black"
            style={{ height: "139px", width: "100%", boxSizing: "border-box" }}
          >
            <img
              src={e?.data?.DesignImage !== "" ? e?.data?.DesignImage : require("../../assets/img/default.jpg")}
              alt=""
              onError={(e) => handleImageError(e)}
              loading="eager"
              id="img4A"
              style={{ height: "100%", width: "100%", objectFit: "contain" }}
            />
          </div>
        </div>
        <div className="part_3_container_4A">
          <div className="part_3_container_4A_sec">
            <div className="part_3_container_4A_record border_bottom4A">
              <div className=" dept_4A border_right4A d-flex align-items-center justify-content-center px-1">DEPT</div>
              <div className="issue_4A border_right4A d-flex align-items-center justify-content-center px-1">ISSUE</div>
              <div className="receive_4A border_right4A d-flex align-items-center justify-content-center px-1">RECEIVE</div>
              <div className="scrap_4A border_right4A d-flex align-items-center justify-content-center px-1">SCRAP</div>
              <div className="pcs_4A border_right4A d-flex align-items-center justify-content-center px-1">PCS</div>
              <div className="worker_4A border_right_4A d-flex align-items-center justify-content-center px-1">WORKER</div>
            </div>
            {DEPT_ROWS.map((label) => renderDeptRow(label))}
            <div className="part_3_container_4A_record border_bottom4A">
              <div className="lh4A dept_4A border_right4A d-flex align-items-center">SLS. INS.</div>
              <div className="ins_wide_4A"></div>
            </div>
            <div className="part_3_container_4A_record border_bottom4A">
              <div className="lh4A dept_4A border_right4A d-flex align-items-center">PRD. INS.</div>
              <div className="ins_wide_4A">
                {/* {getStampText(e)} */}

              </div>
            </div>
            <div className="part_3_container_4A_record ">
              <div className="lh4A dept_4A border_right4A d-flex align-items-center">QC. INS.</div>
              <div className="ins_wide_4A"></div>
            </div>
          </div>
          <div className="barcode_img_container_4A">
            <BarcodeGenerator data={e?.data?.serialjobno} />
          </div>
        </div>
      </div>
    </div>
  );

  console.log("TCL: BagPrint4A -> data", data);
  return (
    <>
      {data?.length === 0 ? (
        <Loader />
      ) : (
        <>
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }} className="d-none-print">
            <div>
              <input
                type="checkbox"
                id="DIaType"
                className="mx-1"
                checked={quoteflag}
                onChange={handleQuotationCheckbox}
              />
              <label htmlFor="DIaType" className="me-3 user-select-none" style={{ fontSize: "12px" }}>
                Quotation No.
              </label>
            </div>

            <div className="print_btn ">
              <button className="btn_white blue print_btn" onClick={(e) => handlePrint(e)}>
                Print
              </button>
            </div>
          </div>
          <section className="print4A print4ANew pad_60_allPrint">
            {Array.from(
              { length: queries?.pageStart },
              (_, index) =>
                index > 0 && (
                  <div key={index} className="container4A container4AA" style={{ border: "0px" }}>
                    <div className="print4Apart_1 print4apart_1" style={{ border: "0px" }}></div>
                  </div>
                )
            )}
            {data?.length > 0 &&
              data?.map((e, i) => {
                return (
                  <React.Fragment key={i}>
                    {e?.additional?.pages?.length > 0 ? (
                      <>
                        {e?.additional?.pages?.map((ele, ind) =>
                          renderFrontCard(e, ele?.data, ele?.length, ind)
                        )}
                        {renderBackCard(e, i + "a")}
                      </>
                    ) : (
                      <>
                        {renderFrontCard(e, [], 14, i + "ab")}
                        {renderBackCard(e, i + "a")}
                      </>
                    )}
                  </React.Fragment>
                );
              })}
          </section>
        </>
      )}
    </>
  );
};
export default BagPrint4;