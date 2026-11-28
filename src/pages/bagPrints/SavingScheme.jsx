import React, { useEffect, useState } from 'react';
import "../../assets/css/prints/SavingScheme.css";
import { GetWipData } from "../../GlobalFunctions/GetWipData";
import Loader from "../../components/Loader";

import { handlePrint } from "../../GlobalFunctions/HandlePrint";

// "2026-04-01" -> "01/04/2026"
const formatDisplayDate = (dateStr) => {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
};

const decodeBase64 = (value) => {
  try {
    return value
      ? new TextDecoder().decode(
          Uint8Array.from(atob(value), (c) => c.charCodeAt(0))
        )
      : "";
  } catch (error) {
    console.error("Base64 decoding failed:", error);
    return "";
  }
};

// "24/11/2026  1:34:11PM"
const getPrintDateTime = () => {
  const now = new Date();
  const date = now.toLocaleDateString("en-GB");
  const time = now
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
    .replace(" ", "");
  return `${date}  ${time}`;
};

const SavingScheme = ({ queries, headers }) => {
  const [data, setData] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const body = {
          con: JSON.stringify({
            id: "",
            mode: "SchemeDetailReport",
            appuserid: queries?.appuserid,
            FormName: "SchemeDetailReport",
            version: queries?.version,
          }),
          p: JSON.stringify({
            GroupName: decodeBase64(queries?.groupname),
            SchemeName: decodeBase64(queries?.schemename),
            FilterStartDate: queries?.fstartdate,
            FilterEndDate: queries?.fenddate,
          }),
          f: "SchemeDetailReport",
        };

        const allDatas = await GetWipData(queries, body);
        setData(allDatas?.Data?.rd || []);
      } catch (error) {
        console.log(error);
      }
    };
    fetchData();
  }, []);

  // Format numbers with Indian commas and 2 decimals
  const formatAmount = (num) => {
    return (Number(num) || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Generic total helper
  const sumBy = (key) =>
    data.reduce((acc, item) => acc + (Number(item?.[key]) || 0), 0);

  // Calculations for summary
  const totalAmount = sumBy("Amount");
  const totalCash = sumBy("Cash");
  const totalCheque = sumBy("Cheque");
  const totalDebitCard = sumBy("DebitCard");
  const totalCreditCard = sumBy("CreditCard");
  const totalRTGS = sumBy("RTGS");
  const totalNEFT = sumBy("NEFT");
  const totalIMPS = sumBy("IMPS");
  const totalUPI = sumBy("UPI");
  const totalETransfer = sumBy("ETransfer");
  const totalWire = sumBy("Wire");
  const totalDiscount = sumBy("Discount");

  const totalCollection =
    totalCash +
    totalCheque +
    totalDebitCard +
    totalCreditCard +
    totalRTGS +
    totalNEFT +
    totalIMPS +
    totalUPI +
    totalETransfer +
    totalWire +
    totalDiscount;

  const collectionRows = [
    { label: "CASH ", value: totalCash },
    { label: "CHEQUE ", value: totalCheque },
    { label: "DEBIT CARD ", value: totalDebitCard },
    { label: "CREDIT CARD ", value: totalCreditCard },
    { label: "RTGS ", value: totalRTGS },
    { label: "NEFT ", value: totalNEFT },
    { label: "IMPS ", value: totalIMPS },
    { label: "UPI ", value: totalUPI },
    { label: "E-TRANSFER ", value: totalETransfer },
    { label: "WIRE ", value: totalWire },
    { label: "DISCOUNT", value: totalDiscount },
  ];

  return data?.length === 0 ? (
    <Loader />
  ) : (
    <div className="collection-summary-container">
      <div className="pbtn" style={{ border: "1px solid #CBCBCB", borderRadius: "4px" }}>
        <input
          type="button"
          id="btnprint"
          value="Print"
          onClick={(e) => handlePrint(e)}
          accessKey="p"
          autoFocus
          style={{
            display: "inline-block",
            borderLeft: "4px solid #5994BB",
            cursor: "pointer",
            padding: "5px 7px",
          }}
        />
      </div>

      {/* PRINT HEADER (print only, repeats on every page) */}
      <div className="print-header">
        <span>{getPrintDateTime()}</span>
      </div>

      {/* PRINT FOOTER (print only, repeats on every page) */}
      <div className="print-footer">
        <div className="print-footer-top">BILLING</div>
        <div className="print-footer-sign">
          <span>PREPARED BY</span>
          <span>CHECKED BY</span>
          <span>VERIFIED BY</span>
        </div>
      </div>

      {/* Spacer table: reserves room for header/footer on every page */}
      <table className="print-layout">
        <thead>
          <tr>
            <td>
              <div className="header-space" />
            </td>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>
              {/* Report Header */}
              <div className="report-header">
                <h2>COLLECTION SUMMARY</h2>
                <h3>
                  {queries?.fstartdate &&
                    queries?.fenddate &&
                    `${formatDisplayDate(queries.fstartdate)} TO ${formatDisplayDate(queries.fenddate)}`}
                </h3>
              </div>

              {/* First Table: Scheme Collection Summary */}
              <table className="report-table">
                <thead>
                  <tr>
                    <th style={{ width: '75%' }}>SCHEME NAME</th>
                    <th style={{ width: '25%' }} className="text-right">AMOUNT</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((item, index) => (
                    <tr key={item?.SrNo ?? index}>
                      <td>{item?.SchemeName}</td>
                      <td className="text-right">{formatAmount(item?.Amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-weight-bold">
                    <td>TOTAL AMOUNT</td>
                    <td className="text-right">{formatAmount(totalAmount)}</td>
                  </tr>
                </tbody>
              </table>

              {/* Second Table: Payment Type Breakdown Summary */}
              <table className="report-table">
                <tbody>
                  {collectionRows.map((row) => (
                    <tr key={row.label}>
                      <td style={{ width: '75%' }}>{row.label}</td>
                      <td style={{ width: '25%' }} className="text-right">
                        {formatAmount(row.value)}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-weight-bold">
                    <td>TOTAL COLLECTION</td>
                    <td className="text-right">{formatAmount(totalCollection)}</td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>

        <tfoot>
          <tr>
            <td>
              <div className="footer-space" />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default SavingScheme;