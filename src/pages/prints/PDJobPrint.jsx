import React, { useEffect, useState } from "react";
import { apiCall, checkMsg, isObjectEmpty } from "../../GlobalFunctions";
import Loader from "../../components/Loader";
import "../../assets/css/prints/PDJobPrint.css";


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

    return (

        <div>


            <div className="pd1_wrapper">


                {result.map((job, i) => {
                    const metalType = [
                        job?.mastermanagement_goldtypename,
                        job?.MasterManagement_goldcolorname,
                    ]
                        .filter(Boolean)
                        .join(" ");

                    return (
                        <div id="BorderContainer" className="border-container">
                            <div id="divinnerPrint" className="div-inner-print">
                                <table className="main-print-table" cellSpacing="0" cellPadding="0">
                                    <tbody>
                                        <tr>
                                            <td colSpan="2">

                                                {headerData?.PrintHeadelLab && (
                                                    <div className="headercls header-left">

                                                        <div colSpan="2" className="job-details-title">
                                                            {headerData?.PrintHeadelLab}
                                                        </div>

                                                    </div>

                                                )}


                                                <div className="headercls header-left">
                                                    <table className="company-info-table">
                                                        <tbody>
                                                            <tr>
                                                                <td className="company-info-left">
                                                                    <table className="company-details-table">
                                                                        <tbody>
                                                                            <tr>
                                                                                <td className="company-name">
                                                                                    <b id="CompanyFullName">{headerData?.CompanyFullName}</b>
                                                                                </td>
                                                                            </tr>

                                                                            <tr>
                                                                                <td id="CompanyAddress" className="company-address">
                                                                                    {headerData?.CompanyAddress}
                                                                                </td>
                                                                            </tr>

                                                                            <tr>
                                                                                <td id="CompanyCity" className="company-city">
                                                                                    {headerData?.CompanyCity}-{headerData?.CompanyPinCode}, {headerData?.CompanyState}({headerData?.CompanyCountry})
                                                                                </td>
                                                                            </tr>

                                                                            <tr>
                                                                                <td id="CompanyTellNo" className="company-phone">
                                                                                    T {headerData?.CompanyTellNo}
                                                                                </td>
                                                                            </tr>

                                                                            <tr className="company-email-row">
                                                                                <td id="CompanyEmail" className="company-email">
                                                                                    {headerData?.CompanyEmail}
                                                                                </td>
                                                                            </tr>
                                                                        </tbody>
                                                                    </table>
                                                                </td>

                                                                <td className="company-logo-cell">
                                                                    <img
                                                                        src={headerData?.PrintLogo}
                                                                        id="Projectlogo"
                                                                        alt="Projectlogo"
                                                                        className="project-logo"
                                                                        onError={(e) => {
                                                                            e.currentTarget.style.visibility = "hidden";
                                                                        }}
                                                                    />
                                                                </td>
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </td>
                                        </tr>

                                        <tr>
                                            <td valign="top">
                                                <table className="job-info-table">
                                                    <tbody>
                                                        <tr>
                                                            <td className="job-number-cell" colSpan="5">
                                                                <table className="job-number-inner-table">
                                                                    <tbody>
                                                                        <tr>
                                                                            <td colSpan="3" className="job-number-content">
                                                                                <label
                                                                                    id="lbljobVersionNo"
                                                                                    className="job-number"
                                                                                >
                                                                                    {job?.JobNo}
                                                                                </label>

                                                                                &nbsp; Dated &nbsp;

                                                                                <strong>
                                                                                    <label
                                                                                        id="lblEntryDate"
                                                                                        className="entry-date"
                                                                                    >
                                                                                        {headerData?.EntryDate}
                                                                                    </label>
                                                                                </strong>

                                                                                &nbsp;&nbsp;

                                                                                <label
                                                                                    id="lblrefrencejobno"
                                                                                    className="reference-job-no"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    </tbody>
                                                                </table>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td
                                                                colSpan="3"
                                                                rowSpan="3"
                                                                id="tdCADInfo"
                                                                className="cad-info"
                                                            >
                                                                <table>
                                                                    <tbody>
                                                                        <tr />
                                                                        <tr>
                                                                            <td className="cad-name">
                                                                                CAD : &nbsp;
                                                                                <label
                                                                                    id="lbldesignername"
                                                                                    className="cad-designer"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    </tbody>
                                                                </table>
                                                            </td>

                                                            <td
                                                                colSpan="3"
                                                                rowSpan="3"
                                                                id="tdCustomerInfo"
                                                                className="customer-info"
                                                            >
                                                                <table>
                                                                    <tbody>
                                                                        <tr>
                                                                            <td colSpan="2">
                                                                                <label
                                                                                    id="lblCustomerFirstName"
                                                                                    className="customer-name"
                                                                                >
                                                                                    {headerData?.CustName}
                                                                                </label>

                                                                            </td>
                                                                        </tr>

                                                                        <tr>
                                                                            <td>
                                                                                Code : &nbsp;
                                                                                <label
                                                                                    id="lblCustomerWithCode"
                                                                                    className="customer-value"
                                                                                >
                                                                                    {headerData?.Customercode}
                                                                                </label>
                                                                            </td>

                                                                            <td>
                                                                                &nbsp;&nbsp;|&nbsp;&nbsp;
                                                                                <label>
                                                                                    M <b>:</b>
                                                                                </label>
                                                                                &nbsp;
                                                                                <label
                                                                                    id="lblcustomermobileno"
                                                                                    className="customer-value"
                                                                                >
                                                                                    {headerData?.customermobileno}
                                                                                </label>
                                                                            </td>
                                                                        </tr>

                                                                        <tr>
                                                                            <td colSpan="2">
                                                                                <label>
                                                                                    Email <b>:</b>
                                                                                </label>
                                                                                &nbsp;
                                                                                <label
                                                                                    id="lblcustomeremail"
                                                                                    className="customer-value"
                                                                                >
                                                                                    {headerData?.customeremail}
                                                                                </label>
                                                                            </td>
                                                                        </tr>

                                                                        <tr>
                                                                            <td>
                                                                                <label>
                                                                                    Sales Representative <b>:</b>
                                                                                </label>
                                                                                &nbsp;
                                                                                <label
                                                                                    id="lblsalesrep"
                                                                                    className="customer-value"
                                                                                >
                                                                                    {headerData?.Job_salesrepfirstname} {headerData?.Job_salesreplastname}
                                                                                </label>
                                                                            </td>

                                                                            <td className="sales-person-cell">
                                                                                <label>
                                                                                    Sales Person <b>:</b>
                                                                                </label>
                                                                                &nbsp;
                                                                                <label
                                                                                    id="lblSalesPerson"
                                                                                    className="customer-value"
                                                                                />
                                                                            </td>
                                                                        </tr>
                                                                    </tbody>
                                                                </table>
                                                            </td>

                                                            <td className="field-label">
                                                                <span>PO # </span><b>:</b>
                                                            </td>

                                                            <td className="field-value po-value">
                                                                <strong>
                                                                    <label id="lblpo">{job?.PO}</label>
                                                                </strong>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label">
                                                                <div>
                                                                    Promise Date <b>:</b>
                                                                </div>
                                                            </td>

                                                            <td className="field-value">
                                                                <strong>
                                                                    <label id="lblpromisedate">
                                                                        {headerData?.EntryDate1}
                                                                    </label>
                                                                </strong>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label">
                                                                <div>
                                                                    Required Designs <b>:</b>
                                                                </div>
                                                            </td>

                                                            <td className="field-value">
                                                                <strong>
                                                                    <label id="requireddesign">{job?.requireddesign}</label>
                                                                </strong>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label column-15">
                                                                Collection
                                                            </td>

                                                            <td className="field-value column-30">
                                                                <label id="lblcollectionname">
                                                                    {job?.mastermanagement_collectionname}
                                                                </label>
                                                            </td>

                                                            <td className="field-label column-15">
                                                                Category
                                                            </td>

                                                            <td
                                                                colSpan="2"
                                                                className="field-value column-45"
                                                            >
                                                                <label id="lblcategoryname">
                                                                    {job?.mastermanagement_categoryname}
                                                                </label>
                                                            </td>
                                                        </tr>

                                                        <tr id="trOtherSize">
                                                            <td className="field-label">
                                                                Sub Category
                                                            </td>

                                                            <td className="field-value">
                                                                <label id="lblsubcategory">
                                                                    {job?.mastermanagement_subcategoryname}
                                                                </label>
                                                            </td>

                                                            <td className="field-label">
                                                                Size
                                                            </td>

                                                            <td colSpan="2" className="field-value size-value">
                                                                <label id="size1">{job?.othersize}</label>
                                                                <label id="size2" />
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label">
                                                                Metal Type
                                                            </td>

                                                            <td className="field-value">
                                                                <label id="lblgoldtypename">
                                                                    {job?.mastermanagement_goldtypename}
                                                                </label>
                                                            </td>

                                                            <td className="field-label">
                                                                Metal Color
                                                            </td>

                                                            <td colSpan="2" className="field-value">
                                                                <label id="lblgoldcolorname">
                                                                    {job?.MasterManagement_goldcolorname}
                                                                </label>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label">
                                                                Diamond Range
                                                            </td>

                                                            <td className="field-value">
                                                                <label id="lblDiamondRange">
                                                                    {job?.diamondrange}
                                                                </label>
                                                            </td>

                                                            <td className="field-label">
                                                                CS Range
                                                            </td>

                                                            <td colSpan="2" className="field-value">
                                                                <label id="lblCSRange">
                                                                    {job?.colorstonerange}
                                                                </label>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label">
                                                                Exp. Net Wt.
                                                            </td>

                                                            <td className="field-value">
                                                                <label id="lblExpNetWt" >
                                                                    {job?.expectedNetWt}
                                                                </label>
                                                            </td>

                                                            <td className="field-label">
                                                                Exp. Gross Wt.
                                                            </td>

                                                            <td colSpan="2" className="field-value">
                                                                <label id="lblExpGrossWt" >
                                                                    {job?.expectedGrossWt}
                                                                </label>
                                                            </td>
                                                        </tr>

                                                        <tr>
                                                            <td className="field-label">
                                                                MRP
                                                            </td>

                                                            <td className="field-value">
                                                                <label id="lblMRP">
                                                                    {job?.MRP} ({job?.Country_CurrencyCode})
                                                                </label>
                                                            </td>

                                                            <td className="field-label">
                                                                MRP Range
                                                            </td>

                                                            <td colSpan="2" className="field-value">
                                                                <label id="lblMRPRange">
                                                                    {job?.MRPRange} ({job?.Country_CurrencyCode})
                                                                </label>
                                                            </td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </td>
                                        </tr>

                                        <tr className="instructionTr">
                                            <td width="21%" colSpan="2" className="section-title-cell">
                                                <span className="section-title">
                                                    SPECIAL INSTRUCTION
                                                </span>
                                            </td>
                                        </tr>

                                        <tr className="instructionTr">
                                            <td
                                                colSpan="2"
                                                className="instruction-content-cell"
                                            >
                                                <div id="divInstruction" className="instruction-content">
                                                    <div>
                                                        <strong>Posted by rocky@admin.in</strong>
                                                        &nbsp;&nbsp;&nbsp;
                                                        <strong>[01/Oct/2026 10:22:16]</strong>
                                                        <br />
                                                    </div>

                                                    <div>
                                                        <span className="instruction-message">
                                                            Log in for more personalized help with writing,
                                                            rewriting, and translation.
                                                        </span>
                                                        <br />
                                                        <br />
                                                    </div>

                                                    <div>
                                                        <strong>Posted by metro@eg.com</strong>
                                                        &nbsp;&nbsp;&nbsp;
                                                        <strong>[01/Oct/2026 15:55:51]</strong>
                                                        <br />
                                                    </div>

                                                    <div>
                                                        <span className="instruction-message">
                                                            <div
                                                                className=""
                                                                dangerouslySetInnerHTML={{
                                                                    __html: job?.Instruction,
                                                                }}
                                                            ></div>
                                                        </span>
                                                        <br />
                                                        <br />
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>

                                        <tr>
                                            <td width="21%" colSpan="2" className="section-container">
                                                <span className="section-title">
                                                    IMAGES UPLOADED
                                                </span>

                                                <div id="tableimage">
                                                    <table className="media-table">
                                                        <tbody>
                                                            <tr>
                                                                <td className="media-cell">
                                                                    <img
                                                                        src="http://nzen/lib/jo/28/images/NoImage.jpg"
                                                                        className="uploaded-image"
                                                                        alt=""
                                                                    />
                                                                </td>
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </td>
                                        </tr>

                                        <tr className="clsprinthide">
                                            <td width="21%" colSpan="2" className="section-container">
                                                <span className="section-title">
                                                    VIDEOS UPLOADED
                                                </span>

                                                <div id="tablevideo">
                                                    <table className="media-table">
                                                        <tbody>
                                                            <tr>
                                                                <td className="media-cell">
                                                                    <span>No Videos Available</span>
                                                                </td>
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </td>
                                        </tr>

                                        <tr className="clsprinthide">
                                            <td width="21%" colSpan="2" className="section-container">
                                                <span className="section-title">
                                                    AUDIOS UPLOADED
                                                </span>

                                                <div id="tableaudio">
                                                    <table className="media-table">
                                                        <tbody>
                                                            <tr>
                                                                <td className="media-cell">
                                                                    <span>No Audios Available</span>
                                                                </td>
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </td>
                                        </tr>

                                        <tr className="clsprinthide">
                                            <td width="21%" colSpan="2" className="section-container">
                                                <span className="section-title">
                                                    DOCUMENTS UPLOADED
                                                </span>

                                                <div id="tablefiles">
                                                    <table className="media-table">
                                                        <tbody>
                                                            <tr>
                                                                <td className="media-cell">
                                                                    <span>No Files Available</span>
                                                                </td>
                                                            </tr>
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </td>
                                        </tr>

                                        <tr>
                                            <td width="21%" colSpan="2" />
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <div id="divprinton" className="div-footer">
                                Printed On : <span id="spnprintedon" />
                            </div>
                        </div>
                    );
                })}
            </div>

        </div>

    );
};

export default PDOrderPrint1;