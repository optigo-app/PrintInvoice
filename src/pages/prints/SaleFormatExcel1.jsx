import React, { useEffect, useState } from 'react';
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

const num = (v) => Number(v) || 0;

// fixed decimals, blank when there is no value
const f3 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(3));
const f2 = (v) => (v === null || v === undefined || v === '' || isNaN(v) ? '' : Number(v).toFixed(2));

// Sale_Format_js347_28102026151157  =>  DDMMYYYYHHMMSS
const pad = (n) => String(n).padStart(2, '0');
const getStamp = () => {
    const d = new Date();
    return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${d.getFullYear()}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

// MasterManagement_DiamondStoneTypeid  ->  1 diamond | 2 colour stone | 3 misc | 4 metal | 5 finding
const typeOf = (line) => line?.MasterManagement_DiamondStoneTypeid;

// stones / finding are printed with the lowest amount first
// (lines with the same amount come in reverse order - same as the excel)
const lowAmountFirst = (list) => [...list].reverse().sort((a, b) => num(a?.Amount) - num(b?.Amount));

/**
 * One job of the excel.
 *   list : jobs that are printed together (normally 1 job, for a group job all jobs of the group)
 *   main : the job whose info (customer, design, labour ...) is printed
 */
const makeJob = (list, main) => {
    const allLines = list.flatMap((e) => e?.all_m_d_c_m ?? []);

    // metals of the main job (primary metal first)
    const metals = (main?.all_m_d_c_m ?? [])
        .filter((l) => typeOf(l) === 4)
        .sort((a, b) => num(b?.IsPrimaryMetal) - num(a?.IsPrimaryMetal));

    // every material line = one excel row
    const lines = [
        ...metals.map((l) => ({ material: 'METAL', data: l })),
        ...lowAmountFirst(allLines.filter((l) => typeOf(l) === 1)).map((l) => ({ material: 'DIAMOND', data: l })),
        ...lowAmountFirst(allLines.filter((l) => typeOf(l) === 2)).map((l) => ({ material: 'CS', data: l })),
        ...lowAmountFirst(allLines.filter((l) => typeOf(l) === 3)).map((l) => ({ material: 'MISC', data: l })),
        ...lowAmountFirst(allLines.filter((l) => typeOf(l) === 5)).map((l) => ({ material: 'FINDING', data: l })),
    ];
    // a job without any material still needs its main row
    if (lines.length === 0) lines.push({ material: '', data: {} });

    return {
        main,
        lines,
        grossWt: list.reduce((s, e) => s + num(e?.grosswt), 0),
        netWt: list.reduce((s, e) => s + num(e?.NetWt), 0),
        totalAmount: list.reduce((s, e) => s + num(e?.TotalAmount), 0),
    };
};

const SaleFormatExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null); // OrganizeDataPrint result (header is used in every row)
    const [jobs, setJobs] = useState([]);       // one item per job, each job has its material lines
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
        // eslint-disable-next-line react-hooks/exhaustive-deps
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

        // jobs are printed in the same order as resultArray.
        // jobs of one group job (same GroupJob) are printed together at the place of the first one.
        const jobArr = [];
        const doneGroups = [];

        (datas?.resultArray ?? []).forEach((e) => {
            if (!e?.GroupJob) {
                jobArr.push(makeJob([e], e));
                return;
            }
            if (doneGroups.includes(e.GroupJob)) return;
            doneGroups.push(e.GroupJob);

            const list = datas.resultArray.filter((x) => x?.GroupJob === e.GroupJob);
            const main = list.find((x) => x?.SrJobno === x?.GroupJob) ?? list[0];
            jobArr.push(makeJob(list, main));
        });

        setResult(datas);
        setJobs(jobArr);
    };

    // auto download once the table is rendered
    useEffect(() => {
        if (!loader && msg === '' && jobs.length > 0) {
            const t = setTimeout(() => {
                const button = document.getElementById('test-table-xls-button');
                if (button) button.click();
            }, 500);
            return () => clearTimeout(t);
        }
    }, [loader, msg, jobs]);

    const header = result?.header;
    const invNo = `${header?.InvoiceNo ?? invoiceNo ?? ''}`.toLowerCase();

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
                        filename={`Sale_Format_${invNo}_${getStamp()}`}
                        sheet={`Sale_Format_${invNo}`}
                        buttonText="Download as XLS"
                    />

                    <table id="table-to-xls">
                        <thead>
                            <tr>
                                <th>invoiceno</th>
                                <th>FG Date</th>
                                <th>Sale Date</th>
                                <th>Reference#</th>
                                <th>CustomerCode</th>
                                <th>Job#</th>
                                <th>DesignNo</th>
                                <th>JewelPcs</th>
                                <th>Brand</th>
                                <th>Collection</th>
                                <th>Category</th>
                                <th>CategoryPrefix</th>
                                <th>SubCategory</th>
                                <th>ProductType</th>
                                <th>Component</th>
                                <th>HUID</th>
                                <th>JewellerySize</th>
                                <th>GrossWt</th>
                                <th>Total Netwt</th>
                                <th>Material</th>
                                <th>Shape</th>
                                <th>Quality</th>
                                <th>Color</th>
                                <th>Size</th>
                                <th>Setting</th>
                                <th>Pcs</th>
                                <th>Netwt</th>
                                <th>Finewt</th>
                                <th>Weight</th>
                                <th>PriceRatio</th>
                                <th>Supplier</th>
                                <th>SalesLabourrate</th>
                                <th>SalesLabourAmount</th>
                                <th>SaleRate</th>
                                <th>SaleAmount</th>
                                <th>OldTag</th>
                                <th>TotalOtherCharge</th>
                                <th>Othercharge</th>
                                <th>Total Amount</th>
                            </tr>
                        </thead>

                        <tbody>
                            {/* every job: 1st line = job info + first material, next lines = only material */}
                            {jobs.map((job, jobIndex) =>
                                job.lines.map((line, lineIndex) => {
                                    const first = lineIndex === 0; // job info is printed only on the first row of the job
                                    const m = job.main;            // main job
                                    const l = line.data;           // material line (metal / diamond / ...)

                                    const isPrimaryMetal = line.material === 'METAL' && l?.IsPrimaryMetal === 1;
                                    const isStone = ['DIAMOND', 'CS', 'MISC'].includes(line.material);
                                    const isMetalOrFinding = ['METAL', 'FINDING'].includes(line.material);

                                    return (
                                        <tr key={`${jobIndex}-${lineIndex}`}>
                                            <td>{header?.InvoiceNo}</td>
                                            <td>{m?.PromiseDate}</td>
                                            <td>{m?.EntryDate}</td>
                                            <td>{header?.BillReferenceNo}</td>
                                            <td>{first ? m?.CustomerCode : ''}</td>
                                            <td>{m?.SrJobno}</td>
                                            <td>{m?.designno}</td>
                                            <td>{m?.Quantity}</td>
                                            <td>{first ? m?.BrandName : ''}</td>
                                            <td>{first ? m?.Collectionname : ''}</td>
                                            <td>{first ? m?.Categoryname : ''}</td>
                                            <td>{first ? m?.Category_Prefix : ''}</td>
                                            <td>{first ? m?.SubCategoryname : ''}</td>
                                            <td>{first ? m?.MasterManagement_producttypename : ''}</td>
                                            <td></td>
                                            <td>{first ? m?.HUID : ''}</td>
                                            <td>{first ? m?.Size : ''}</td>
                                            <td>{first ? f3(job.grossWt) : ''}</td>
                                            <td>{first ? f3(job.netWt) : ''}</td>

                                            {/* ---- material line ---- */}
                                            <td>{line.material}</td>
                                            <td>{l?.ShapeName}</td>
                                            <td>{l?.QualityName}</td>
                                            <td>{l?.Colorname}</td>
                                            <td>{isStone ? l?.SizeName : ''}</td>
                                            <td>{isStone ? l?.SettingName : ''}</td>
                                            <td>{isStone ? l?.Pcs : ''}</td>
                                            <td>{isPrimaryMetal ? f3(job.netWt) : ''}</td>
                                            <td>{isPrimaryMetal || line.material === 'FINDING' ? f3(l?.FineWt) : ''}</td>
                                            <td>{f3(l?.Wt)}</td>
                                            <td>{isMetalOrFinding ? f3(num(l?.SizeName) - num(l?.metalWastage1)) : ''}</td>
                                            <td>{l?.Supplier}</td>

                                            {/* ---- labour / amounts ---- */}
                                            <td>{first ? f2(m?.MaKingCharge_Unit) : ''}</td>
                                            <td>{first ? f2(m?.MakingAmount) : ''}</td>
                                            <td>{f2(l?.Rate)}</td>
                                            <td>{f2(l?.Amount)}</td>
                                            <td></td>
                                            <td>{first ? f2(m?.OtherCharges) : ''}</td>
                                            <td></td>
                                            <td>{first ? f2(job.totalAmount) : ''}</td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">{msg}</p>
            )}
        </>
    );
};

export default SaleFormatExcel;