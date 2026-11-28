import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const NBSP = '\u00A0';

const num = (v) => Number(v) || 0;

// blank when empty / zero, otherwise fixed decimals
const f3 = (v) => (num(v) === 0 ? '' : num(v).toFixed(3));
const f2 = (v) => (num(v) === 0 ? '' : num(v).toFixed(2));

const getFileName = () => {
    const d = new Date();
    const stamp = `${d.getDate()}${d.getMonth() + 1}${d.getFullYear()}${d.getHours()}${d.getMinutes()}${d.getSeconds()}`;
    return `Sales_Misc_${stamp}`;
};

const cellStyle = {
    border: '1px solid #000',
    padding: '2px 6px',
    fontSize: '13px',
    textAlign: 'center',
    whiteSpace: 'nowrap',
};

const headStyle = {
    ...cellStyle,
    fontWeight: 'bold',
    textTransform: 'uppercase',
};

const SalesMiscExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [rows, setRows] = useState([]);
    const [shapes, setShapes] = useState([]); 
    const [fileName] = useState(getFileName);
    const [msg, setMsg] = useState('');
    const [loader, setLoader] = useState(true);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === '200') {
                    const isEmpty = isObjectEmpty(data?.Data);
                    if (!isEmpty) {
                        loadData(data?.Data);
                        setLoader(false);
                    } else {
                        setLoader(false);
                        setMsg('Data Not Found');
                    }
                } else {
                    setLoader(false);
                    const err = checkMsg(data?.Message);
                    console.log(data?.Message);
                    setMsg(err);
                }
            } catch (error) {
                console.log(error);
            }
        };
        sendData();
        // eslint-disable-next-line
    }, []);

    const loadData = (data) => {
        const copydata = cloneDeep(data);

        const address = copydata?.BillPrint_Json[0]?.Printlable?.split('\r\n');
        copydata.BillPrint_Json[0].address = address;

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );

        const jobs = [...(datas?.resultArray ?? [])].sort((a, b) => num(a?.SrNo) - num(b?.SrNo));

        // ---- Invoice No (StockDocumentNo) – same for all rows
        let invNo = '';
        for (const e of jobs) {
            const found = (e?.misc ?? []).find((m) => m?.StockDocumentNo)?.StockDocumentNo
                ?? e?.metal?.[0]?.StockDocumentNo;
            if (found) {
                invNo = found;
                break;
            }
        }
        if (!invNo) invNo = datas?.header?.InvoiceNo ?? '';

        // ---- unique shape names (keeps order of first appearance)
        const shapeList = [];
        jobs.forEach((e) => {
            (e?.misc ?? []).forEach((m) => {
                const name = String(m?.ShapeName ?? '').trim();
                if (name && !shapeList.includes(name)) shapeList.push(name);
            });
        });

        // ---- build rows
        const rowArr = jobs.map((e) => {
            // sum wt / amount shape wise for this job (same shape can come more than once)
            const shapeMap = {};
            (e?.misc ?? []).forEach((m) => {
                const name = String(m?.ShapeName ?? '').trim();
                if (!name) return;
                if (!shapeMap[name]) shapeMap[name] = { wt: 0, amt: 0 };
                shapeMap[name].wt += num(m?.Wt);
                shapeMap[name].amt += num(m?.Amount);
            });

            return {
                invoiceNo: invNo,
                itemName: e?.designno ?? '',
                grossWt: e?.grosswt,
                stoneWt: e?.totals?.misc?.Wt,
                netWt: e?.NetWt,
                shapeMap,
                purity: e?.MetalPurity ?? '',
                wastage: e?.SubCategoryname ?? '',
                subCategory: e?.Categoryname ?? '',
                gender: '',
                size: e?.Size ?? '',
                // NBSP stops excel from converting "1/136910" into a date
                barcode: `${e?.SrJobno ?? ''}${NBSP}`,
                certno: `${e?.certno ?? ''}`,
            };
        });

        setResult(datas);
        setShapes(shapeList);
        setRows(rowArr);
    };
     // auto download once the table is rendered
     useEffect(() => {
        if (!loader && msg === '') {
            const t = setTimeout(() => {
                const button = document.getElementById('test-table-xls-button');
                if (button) button.click();
            }, 500);
            return () => clearTimeout(t);
        }
    }, [loader, msg]);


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
                        filename={fileName}
                        sheet={fileName}
                        buttonText="Download as XLS"
                    />

                    <table id="table-to-xls" style={{ borderCollapse: 'collapse', marginTop: '10px' }}>
                        <thead>
                            <tr>
                                <th style={headStyle}>Invoice No.</th>
                                <th style={headStyle}>Item Name</th>
                                <th style={headStyle}>Gross Weight</th>
                                <th style={headStyle}>Stone Weight</th>
                                <th style={headStyle}>Net Wt</th>

                                {/* dynamic misc columns */}
                                {shapes.map((s) => (
                                    <React.Fragment key={s}>
                                        <th style={headStyle}>{`${s} Weight`}</th>
                                        <th style={headStyle}>{`${s} Amount`}</th>
                                    </React.Fragment>
                                ))}

                                <th style={headStyle}>Purity</th>
                                <th style={headStyle}>Wastage</th>
                                <th style={headStyle}>Sub Category</th>
                                <th style={headStyle}>Gender</th>
                                <th style={headStyle}>Size</th>
                                <th style={headStyle}>Barcode</th>
                                <th style={headStyle}>PO</th>
                            </tr>
                        </thead>

                        <tbody>
                            {rows.map((r, i) => (
                                <tr key={i}>
                                    <td style={cellStyle}>{r.invoiceNo}</td>
                                    <td style={cellStyle}>{r.itemName}</td>
                                    <td style={cellStyle}>{f3(r.grossWt)}</td>
                                    <td style={cellStyle}>{f3(r.stoneWt)}</td>
                                    <td style={cellStyle}>{f3(r.netWt)}</td>

                                    {shapes.map((s) => (
                                        <React.Fragment key={s}>
                                            <td style={cellStyle}>{f3(r.shapeMap[s]?.wt)}</td>
                                            <td style={cellStyle}>{f2(r.shapeMap[s]?.amt)}</td>
                                        </React.Fragment>
                                    ))}

                                    <td style={cellStyle}>{r.purity}</td>
                                    <td style={cellStyle}>{r.wastage}</td>
                                    <td style={cellStyle}>{r.subCategory}</td>
                                    <td style={cellStyle}>{r.gender}</td>
                                    <td style={cellStyle}>{r.size}</td>
                                    <td style={cellStyle}>{r.barcode}</td>
                                    <td style={cellStyle}>{r.certno}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
            )}
        </>
    );
};

export default SalesMiscExcel; 