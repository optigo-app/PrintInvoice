import React from 'react';
import "../../assets/css/prints/SavingScheme.css";

const SavingScheme = () => {
  // Dummy data array provided
  const dummyData = [
    {
      icount: 24,
      SrNo: "1",
      GroupName: "",
      SchemeName: "NG ELEVEN PLUS -  NGA-1000",
      EntryDate: null,
      PaymentEntryDate: "13 Jul 2026",
      SchemeAmount: 20000,
      Amount: 1000,
      RemainingAmount: 19000,
      Cash: 0,
      Cheque: 1000,
      DebitCard: 0,
      CreditCard: 0,
      RTGS: 0,
      NEFT: 0,
      IMPS: 0,
      UPI: 0,
      ETransfer: 0,
      Wire: 0,
      Discount: 0
    },
    {
      icount: 24,
      SrNo: "2",
      GroupName: "0709Test1",
      SchemeName: "0709Test1",
      EntryDate: "07 Sep 2026",
      PaymentEntryDate: "23 Sep 2026",
      SchemeAmount: 56800,
      Amount: 28400,
      RemainingAmount: 28400,
      Cash: 14200,
      Cheque: 14200,
      DebitCard: 0,
      CreditCard: 0,
      RTGS: 0,
      NEFT: 0,
      IMPS: 0,
      UPI: 0,
      ETransfer: 0,
      Wire: 0,
      Discount: 0
    },
    {
      icount: 24,
      SrNo: "3",
      GroupName: "DIVA",
      SchemeName: "DIVA2026",
      EntryDate: null,
      PaymentEntryDate: "12 Sep 2026",
      SchemeAmount: 1220000,
      Amount: 26214166.7,
      RemainingAmount: -24994166.7,
      Cash: 26017500,
      Cheque: 40000,
      DebitCard: 10000,
      CreditCard: 10000,
      RTGS: 10000,
      NEFT: 10000,
      IMPS: 10000,
      UPI: 10000,
      ETransfer: 10000,
      Wire: 10000,
      Discount: 76666.7
    },
    {
      icount: 24,
      SrNo: "4",
      GroupName: "Diwali",
      SchemeName: "Diwali",
      EntryDate: null,
      PaymentEntryDate: "13 Jul 2026",
      SchemeAmount: 5000,
      Amount: 2000,
      RemainingAmount: 3000,
      Cash: 200,
      Cheque: 100,
      DebitCard: 0,
      CreditCard: 0,
      RTGS: 0,
      NEFT: 0,
      IMPS: 0,
      UPI: 0,
      ETransfer: 0,
      Wire: 0,
      Discount: 1700
    },
    {
      icount: 24,
      SrNo: "5",
      GroupName: "DIWALI",
      SchemeName: "DIWALI SCHEME",
      EntryDate: null,
      PaymentEntryDate: "15 Sep 2026",
      SchemeAmount: 72000,
      Amount: 66000,
      RemainingAmount: 6000,
      Cash: 50000,
      Cheque: 0,
      DebitCard: 0,
      CreditCard: 0,
      RTGS: 0,
      NEFT: 0,
      IMPS: 0,
      UPI: 0,
      ETransfer: 0,
      Wire: 0,
      Discount: 16000
    },
    {
      icount: 24,
      SrNo: "6",
      GroupName: "Diwali scheme",
      SchemeName: "DIW24000",
      EntryDate: null,
      PaymentEntryDate: "13 Aug 2026",
      SchemeAmount: 48000,
      Amount: 8000,
      RemainingAmount: 40000,
      Cash: 8000,
      Cheque: 0,
      DebitCard: 0,
      CreditCard: 0,
      RTGS: 0,
      NEFT: 0,
      IMPS: 0,
      UPI: 0,
      ETransfer: 0,
      Wire: 0,
      Discount: 0
    },
    {
      icount: 24,
      SrNo: "7",
      GroupName: "Diwali scheme",
      SchemeName: "diw72000",
      EntryDate: null,
      PaymentEntryDate: "11 Sep 2026",
      SchemeAmount: 216000,
      Amount: 159000,
      RemainingAmount: 57000,
      Cash: 123000,
      Cheque: 18000,
      DebitCard: 0,
      CreditCard: 6000,
      RTGS: 0,
      NEFT: 0,
      IMPS: 0,
      UPI: 0,
      ETransfer: 0,
      Wire: 0,
      Discount: 12000
    }
  ];

  // Helper function to format numbers with commas and 2 decimals
  const formatAmount = (num) => {
    return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Calculations for summary
  const totalAmount = dummyData.reduce((acc, item) => acc + item.Amount, 0);
  const totalCash = dummyData.reduce((acc, item) => acc + item.Cash, 0);
  const totalCheque = dummyData.reduce((acc, item) => acc + item.Cheque, 0);
  const totalDebitCard = dummyData.reduce((acc, item) => acc + item.DebitCard, 0);
  const totalCreditCard = dummyData.reduce((acc, item) => acc + item.CreditCard, 0);
  const totalRTGS = dummyData.reduce((acc, item) => acc + item.RTGS, 0);
  const totalNEFT = dummyData.reduce((acc, item) => acc + item.NEFT, 0);
  const totalIMPS = dummyData.reduce((acc, item) => acc + item.IMPS, 0);
  const totalUPI = dummyData.reduce((acc, item) => acc + item.UPI, 0);
  const totalETransfer = dummyData.reduce((acc, item) => acc + item.ETransfer, 0);
  const totalWire = dummyData.reduce((acc, item) => acc + item.Wire, 0);
  const totalDiscount = dummyData.reduce((acc, item) => acc + item.Discount, 0);

  const totalCollection = 
    totalCash + totalCheque + totalDebitCard + totalCreditCard + 
    totalRTGS + totalNEFT + totalIMPS + totalUPI + totalETransfer + totalWire + totalDiscount;

  return (
    <div className="collection-summary-container">
      {/* Report Header */}
      <div className="report-header">
        <h2>COLLECTION SUMMARY</h2>
        <h3>15/09/2026 TO 15/09/2026 (TRICHY)</h3>
      </div>

      {/* First Table: Scheme Collection Summary (Dynamic Mapping) */}
      <table className="report-table">
        <thead>
          <tr>
            <th style={{ width: '75%' }}>SCHEME NAME</th>
            <th style={{ width: '25%' }} className="text-right">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {dummyData.map((item, index) => (
            <tr key={index}>
              <td>{item.SchemeName}</td>
              <td className="text-right">{formatAmount(item.Amount)}</td>
            </tr>
          ))}
          <tr className="font-weight-bold">
            <td>TOTAL AMOUNT</td>
            <td className="text-right">{formatAmount(totalAmount)}</td>
          </tr>
        </tbody>
      </table>

      {/* Section Links / Filters */}
      <div className="section-links">
        <div className="link-item">RECEIPT</div>
        <div className="link-item">PAYMENT</div>
        <div className="link-item">NET AMOUNT</div>
      </div>

      {/* Second Table: Detailed Payment Type Breakdown Summary */}
      <table className="report-table">
        <tbody>
          <tr>
            <td style={{ width: '75%' }}>CASH COLLECTION</td>
            <td style={{ width: '25%' }} className="text-right">{formatAmount(totalCash)}</td>
          </tr>
          <tr>
            <td>CARD COLLECTION</td>
            <td className="text-right">{formatAmount(totalDebitCard + totalCreditCard)}</td>
          </tr>
          <tr>
            <td>CHEQUE COLLECTION</td>
            <td className="text-right">{formatAmount(totalCheque)}</td>
          </tr>
          <tr>
            <td>E-TRANSFER COLLECTION</td>
            <td className="text-right">{formatAmount(totalETransfer)}</td>
          </tr>
          <tr>
            <td>OTHERS COLLECTION</td>
            <td className="text-right">{formatAmount(totalRTGS + totalNEFT + totalIMPS + totalUPI + totalWire)}</td>
          </tr>
          <tr>
            <td>GIFT ADJUSTMENT</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>HOME COLLECTION CASH</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>HOME COLLECTION CARD</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>VA COLLECTION</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>ONLINE COLLECTION</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>ADVANCE COLLECTION</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>ONLINE OTHER COLLECTION</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr className="font-weight-bold">
            <td>TOTAL COLLECTION</td>
            <td className="text-right">{formatAmount(totalCollection)}</td>
          </tr>
          <tr>
            <td>CANCEL BILLS AMOUNT</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr className="font-weight-bold">
            <td>TOTAL</td>
            <td className="text-right">{formatAmount(totalCollection)}</td>
          </tr>
          <tr>
            <td>CLOSED CHITS AMOUNT</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>CLOSED CHITS ADDITION</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>CLOSED CHITS DEDUCTION</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>CLOSED CHITS NETT</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>CASH INCENTIVE</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr>
            <td>CARD/CHQ/E-T/OTHER INCENTIVE</td>
            <td className="text-right">0.00</td>
          </tr>
          <tr className="font-weight-bold">
            <td>NET COLLECTION AMOUNT</td>
            <td className="text-right">{formatAmount(totalCollection)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export default SavingScheme;