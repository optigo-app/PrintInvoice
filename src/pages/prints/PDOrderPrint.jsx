import React, { useEffect, useState } from "react";
import { apiCall, checkMsg, isObjectEmpty } from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import "../../assets/css/prints/PDOrderPrint.css";
import Button from "./../../GlobalFunctions/Button";

// "/Date(1790706600000+0530)/" -> "30 Sep 2026"
const formatDotNetDate = (value) => {
    if (!value) return "";
    const match = /\/Date\((-?\d+)/.exec(value);
    if (!match) return value;
    return new Date(Number(match[1]))
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            timeZone: "Asia/Kolkata",
        })
        .replace(/,/g, "");
};

// first non-empty size field of the job


const PDOrderPrint1 = ({ token, invoiceNo, printName, urls, evn, ApiVer }) => {
    const [result, setResult] = useState([]);
    const [headerData, setHeaderData] = useState({});
    const [msg, setMsg] = useState("");
    const [loader, setLoader] = useState(true);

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
                    const isEmpty = isObjectEmpty(data?.Data);
                    if (!isEmpty) {
                        const json1 = data?.Data?.BillPrint_Json1;
                        setResult(Array.isArray(json1) ? json1 : json1 ? [json1] : []);
                        setHeaderData(data?.Data?.BillPrint_Json?.[0] || {});
                        setLoader(false);
                    } else {
                        setLoader(false);
                        setMsg("Data Not Found");
                    }
                } else {
                    setLoader(false);
                    setMsg(checkMsg(data?.Message));
                }
            } catch (error) {
                console.error(error);
                setLoader(false);
                setMsg("Something went wrong");
            }
        };
        sendData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (loader) return <Loader />;

    if (msg !== "") {
        return (
            <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
                {msg}
            </p>
        );
    }


    console.log("TCL:result ", result);
    console.log("TCL:headerData ", headerData);

    return (

        <div>
            <Button className="btn_print" />

            <div className="pd1_wrapper">
                {headerData?.PrintHeadelLab && (
                    <div className="headerlable">
                        {headerData?.PrintHeadelLab}
                    </div>

                )}



                {result.map((job, i) => {
                    const metalType = [
                        job?.mastermanagement_goldtypename,
                        job?.MasterManagement_goldcolorname,
                    ]
                        .filter(Boolean)
                        .join(" ");

                    return (
                        <div className="pd1_card" key={job?.id ?? i}>
                            <div className="OrderContainer">
                                <div className="order-details">
                                    {/* Left Column */}
                                    <div className="detail-column">
                                        <div className="detail-row">
                                            <span className="label">Category</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.mastermanagement_categoryname}</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">Metal Type</span>
                                            <span className="colon">:</span>
                                            <span className="value bold"> {job?.mastermanagement_goldtypename} {job?.MasterManagement_goldcolorname}</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">Metal Wt</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.expectedNetWt ? job?.expectedNetWt : "0"} gm</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">D.Wt</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.diamondrange ? job?.diamondrange : "0"} cts</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">C.Wt</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.colorstonerange ? job?.colorstonerange : "0"} cts</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">Size</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.othersize ? job?.othersize : "0"}</span>
                                        </div>
                                    </div>

                                    {/* Right Column */}
                                    <div className="detail-column">
                                        <div className="detail-row">
                                            <span className="label">Job#</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.JobNo ? job?.JobNo : ""}</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">PO</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.PO}</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">Delivery Date</span>
                                            <span className="colon">:</span>
                                            <span className="value bold"> {headerData?.EntryDate}</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">MRP</span>
                                            <span className="colon">:</span>
                                            <span className="value bold">{job?.MRP ? job?.MRP : "0"} ({job?.Country_CurrencyCode})</span>
                                        </div>
                                        <div className="detail-row">
                                            <span className="label">MRP Range</span>
                                            <span className="colon">:</span>
                                            <span className="value bold"> {job?.MRPRange ? job?.MRPRange : "0-0"}% (INR)</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Image Placeholder */}
                                <div className="image-container">
                                    <img
                                        src="https://via.placeholder.com/300?text=No+Image"
                                        alt="Product Placeholder"
                                        className="product-image"
                                    />
                                </div>

                                <div className="remarks-section">
                                    <p>Remarks:</p>
                                    <div className="remarks-details">
                                        <b>posted by </b>
                                         
                                        <div
                                            className=""
                                            dangerouslySetInnerHTML={{
                                                __html: job?.Instruction,
                                            }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

        </div>

    );
};

export default PDOrderPrint1;