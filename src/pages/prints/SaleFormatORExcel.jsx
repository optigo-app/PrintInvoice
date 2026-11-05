import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

/* ---------------- helpers ---------------- */
const num = (v) => Number(v) || 0;
const f3 = (v) => num(v).toFixed(3);

const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
    const d = new Date();
    return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// all material lines of one job (every line = one excel row)
// order : metal, finding, diamonds, colorstone, misc
const getLines = (e) => [
    ...(e?.metal || []).map((data) => ({ kind: 'METAL', data })),
    ...(e?.finding || []).map((data) => ({ kind: 'FINDING', data })),
    ...(e?.diamonds || []).map((data) => ({ kind: 'DIAMOND', data })),
    ...(e?.colorstone || [])
        .filter((c) => c.MasterManagement_DiamondStoneTypeid === 2)
        .map((data) => ({ kind: 'COLORSTONE', data })),
    ...(e?.misc || []).map((data) => ({ kind: 'MISC', data })),
];

/* ---------------- component ---------------- */
const SaleFormatORExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null); // organised data
    const [msg, setMsg] = useState('');
    const [loader, setLoader] = useState(true);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === '200') {
                    if (!isObjectEmpty(data?.Data)) {
                        loadData(data?.Data);
                        setLoader(false);
                    } else {
                        setLoader(false);
                        setMsg('Data Not Found');
                    }
                } else {
                    setLoader(false);
                    setMsg(checkMsg(data?.Message));
                }
            } catch (error) {
                console.log(error);
            }
        };
        sendData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadData = (data) => {
        const copydata = cloneDeep(data);
        copydata.BillPrint_Json[0].address = copydata?.BillPrint_Json[0]?.Printlable?.split('\r\n');

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );

        setResult(datas);
    };

    // download automatically once the table is drawn
    useEffect(() => {
        if (!loader && msg === '' && result) {
            const timer = setTimeout(() => {
                const button = document.getElementById('test-table-xls-button');
                if (button) button.click();
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [loader, msg, result]);

    return (
        <>
            {loader ? (
                <Loader />
            ) : msg === '' ? (
                <div style={{ paddingBottom: '5rem' }}>
                    <ReactHTMLTableToExcel
                        id="test-table-xls-button"
                        className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                        table="table-to-xls"
                        filename={`ASN_PO_JOURNAL_${result?.header?.InvoiceNo ?? invoiceNo}_${getStamp()}`}
                        sheet="Sheet1"
                        buttonText="Download as XLS"
                    />

                    <div style={{ overflow: 'auto' }}>
                        <table id="table-to-xls">
                            <thead>
                                <tr>
                                    <th>PO Jour LineNum</th>
                                    <th>PO Number</th>
                                    <th>PO Line Number</th>
                                    <th>Job No</th>
                                    <th>Item Number</th>
                                    <th>Item Description</th>
                                    <th>Gross Weight</th>
                                    <th>Net Weight</th>
                                    <th>UOM</th>
                                    <th>Material</th>
                                    <th>BOM Item Number</th>
                                    <th>BOM Item Description</th>
                                    {/* <th>Material Type</th> */}
                                    <th>BOM Line Number</th>
                                    <th>BOM Configuration</th>
                                    <th>BOM Colour</th>
                                    <th>BOM Size</th>
                                    <th>No. of Pieces</th>
                                    <th>Weight</th>
                                    <th>UOM</th>
                                </tr>
                            </thead>

                            <tbody>
                                {(result?.resultArray ?? []).map((e, index) => (
                                    <React.Fragment key={index}>

                                        {/* every material line = one row.
                        first row also carries the job columns (1 - 9) */}
                                        {(getLines(e).length > 0 ? getLines(e) : [{ kind: '', data: {} }]).map((line, i) => (
                                            <tr key={i}>

                                                {/* ---- job columns : only first row ---- */}
                                                <td>{i === 0 ? index + 1 : ''}</td>
                                                <td>{i === 0 ? e.PO : ''}</td>
                                                <td>{i === 0 ? e.lineid : ''}</td>
                                                <td>{i === 0 ? "'" + e.SrJobno : ''}</td>
                                                <td>{i === 0 ? e.designno : ''}</td>
                                                <td>{i === 0 ? e.Categoryname : ''}</td>
                                                <td>{i === 0 ? f3(e.grosswt) : ''}</td>
                                                <td>{i === 0 ? f3(num(e.totals?.metal?.Weight) + num(e.totals?.finding?.Wt)) : ''}</td>
                                                <td>{i === 0 ? 'GM' : ''}</td>

                                                {/* ---- material columns : every row ---- */}
                                                <td>{line.data.MasterManagement_DiamondStoneTypeName}</td>
                                                <td>
                                                    {['METAL', 'FINDING'].includes(line.kind)
                                                        ? line.data.ShapeName + ' ' + line.data.QualityName + ' ' + line.data.Colorname
                                                        : line.kind
                                                            ? `${line.data.Shape_Code} ${line.data.Quality_Code} ${line.data.Color_Code}`
                                                            : ''}
                                                </td>
                                                <td>
                                                    {['METAL', 'FINDING'].includes(line.kind)
                                                         ? line.data.ShapeName + ' ' + line.data.QualityName + ' ' + line.data.Colorname
                                                        : line.kind
                                                            ? `${line.data.Shape_Code} ${line.data.Quality_Code} ${line.data.Color_Code}`
                                                            : ''}
                                                </td>
                                                {/* <td>{line.data.MaterialTypeName}</td> */}
                                                <td>{line.kind ? i + 1 : ''}</td>
                                                <td>{['METAL', 'FINDING'].includes(line.kind) ? line.data.QualityName : ''}</td>
                                                <td>{['METAL', 'FINDING'].includes(line.kind) ? line.data.Colorname : ''}</td>
                                                <td>{['METAL', 'FINDING', ''].includes(line.kind) ? '' : line.data.SizeName}</td>
                                                <td>{line.kind ? line.data.Pcs : ''}</td>
                                                <td>{line.kind ? f3(line.data.Weight) : ''}</td>
                                                <td>{line.kind ? (['DIAMOND', 'COLORSTONE'].includes(line.kind) ? 'CT' : 'GM') : ''}</td>
                                            </tr>
                                        ))}

                                    </React.Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
            )}
        </>
    );
};

export default SaleFormatORExcel;
