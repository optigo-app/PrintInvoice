
// http://localhost:3000/?tkn=OTA2NTQ3MTcwMDUzNTY1MQ==&invn=anMzNDc=&evn=U2FsZQ==&pnm=c3RvY2sgZm9ybWF0IGV4Y2Vs&up=aHR0cDovL256ZW4vam8vYXBpLWxpYi9BcHAvU2FsZUJpbGxfSnNvbg==&etp=ZXhjZWw=&ctv=NzE=


import React, { useEffect, useState } from 'react'
import { apiCall, checkMsg, isObjectEmpty } from '../../GlobalFunctions';
import Loader from '../../components/Loader';
import ReactHTMLTableToExcel from 'react-html-table-to-excel';
import { OrganizeDataPrint } from '../../GlobalFunctions/OrganizeDataPrint';
import { cloneDeep } from 'lodash';

// job is a child of a group job (its metal / stones are shown under the group job)
const isGroupChild = (e) => !!e?.GroupJob && e?.GroupJob !== e?.SrJobno;

// timestamp for file name  (ddmmyyyyhhmmss)
const getStamp = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}${p(d.getMonth() + 1)}${d.getFullYear()}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

const StockFormatExcel = ({ urls, token, invoiceNo, printName, evn, ApiVer }) => {
    const [result, setResult] = useState(null);
    const [result2, setResult2] = useState([]);
    const [msg, setMsg] = useState("");
    const [loader, setLoader] = useState(true);

    useEffect(() => {
        const sendData = async () => {
            try {
                const data = await apiCall(token, invoiceNo, printName, urls, evn, ApiVer);
                if (data?.Status === '200') {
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
                console.log(error);
            }
        }
        sendData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadData = (data) => {
        const copydata = cloneDeep(data);

        let address = copydata?.BillPrint_Json[0]?.Printlable?.split("\r\n");
        copydata.BillPrint_Json[0].address = address;

        const datas = OrganizeDataPrint(
            copydata?.BillPrint_Json[0],
            copydata?.BillPrint_Json1,
            copydata?.BillPrint_Json2
        );

        const all = datas?.resultArray ?? [];

        // jobs are listed in design no order, child jobs of a group job are merged in the group job
        const heads = all?.filter((e) => !isGroupChild(e) && e?.IsEdit === 1)
            .sort((a, b) => {
                const x = String(a?.designno ?? "");
                const y = String(b?.designno ?? "");
                return x < y ? -1 : x > y ? 1 : 0;
            });

        const shapeDesc = (a, b) => {
            const x = String(a?.ShapeName ?? "");
            const y = String(b?.ShapeName ?? "");
            return x < y ? 1 : x > y ? -1 : 0;
        };

        const lines = [];

        heads.forEach((job) => {
            const group = [job, ...all.filter((c) => isGroupChild(c) && c?.GroupJob === job?.SrJobno)];

            const primaries = group.flatMap((e) => (e?.metal ?? []).filter((m) => m?.IsPrimaryMetal === 1));
            const seconds = group.flatMap((e) => (e?.metal ?? []).filter((m) => m?.IsPrimaryMetal !== 1));
            const dias = group.flatMap((e) => e?.diamonds ?? []).sort((a, b) => (Number(a?.Wt) || 0) - (Number(b?.Wt) || 0));
            const clrs = group
                .flatMap((e) => (e?.colorstone ?? []).filter((a) => a?.MasterManagement_DiamondStoneTypeid === 2))
                .sort(shapeDesc);
            const miscs = group
                .flatMap((e) => (e?.misc ?? []).filter((a) => a?.IsHSCOE === 0))
                .sort(shapeDesc);

            // main metal line
            lines.push({
                job,
                kind: 'metal',
                material: 'METAL',
                main: true,
                a: primaries[0] ?? {},
                wt: primaries.reduce((s, m) => s + (Number(m?.Wt) || 0), 0),
            });
            // other metal lines
            seconds.forEach((m) => lines.push({ job, kind: 'metal', material: 'METAL', main: false, a: m, wt: Number(m?.Wt) || 0 }));
            // diamonds
            dias.forEach((a) => lines.push({ job, kind: 'dia', material: 'DIAMOND', main: false, a, wt: Number(a?.Wt) || 0 }));
            // color stones
            clrs.forEach((a) => lines.push({ job, kind: 'cs', material: 'CS', main: false, a, wt: Number(a?.Wt) || 0 }));
            // misc
            miscs.forEach((a) => lines.push({ job, kind: 'misc', material: 'MISC', main: false, a, wt: Number(a?.Wt) || 0 }));
        });

        setResult2(lines);
        setResult(datas);

        // for download excel direct
        setTimeout(() => {
            const button = document.getElementById('test-table-xls-button');
            button.click();
        }, 500);

        //loadData end
    }

    return (
        <>
            {
                loader ? <Loader /> : <>
                    {
                        msg === '' ? <>
                            <div style={{ paddingBottom: '5rem' }}>
                                <ReactHTMLTableToExcel
                                    id="test-table-xls-button"
                                    className="download-table-xls-button btn btn-success text-black bg-success px-2 py-1 fs-5"
                                    table="table-to-xls"
                                    filename={`Stock_Format_${String(result?.header?.InvoiceNo ?? '').toLowerCase()}_${getStamp()}`}
                                    sheet={`Stock_Format_${String(result?.header?.InvoiceNo ?? '').toLowerCase()}`}
                                    buttonText="Download as XLS"
                                />
                                <div style={{ overflowX: 'auto' }}>
                                    <table id='table-to-xls'>
                                        <thead>
                                            <tr>
                                                <th>invoiceno</th>
                                                <th>FG Date</th>
                                                <th>Reference#</th>
                                                <th>ManufacturerCode</th>
                                                <th>OpeningSupplier</th>
                                                <th>jobno</th>
                                                <th>DesignNo</th>
                                                <th>Brand</th>
                                                <th>Collection</th>
                                                <th>Category</th>
                                                <th>CategoryPrefix</th>
                                                <th>SubCategory</th>
                                                <th>ProductType</th>
                                                <th>Component</th>
                                                <th>Material</th>
                                                <th>Type</th>
                                                <th>Shape</th>
                                                <th>Quality</th>
                                                <th>Color</th>
                                                <th>Size</th>
                                                <th>Setting</th>
                                                <th>Pcs</th>
                                                <th>Weight</th>
                                                <th>PriceRatio</th>
                                                <th>Supplier</th>
                                                <th>AddInGrossWt</th>
                                                <th>PurchaseRate</th>
                                                <th>RateOnPcs</th>
                                                <th>SaleMarkup</th>
                                                <th>SalesMarkupIn</th>
                                                <th>IsOnPcs</th>
                                                <th>IsSampleLineJob</th>
                                                <th>PurchaseLabourOn</th>
                                                <th>PurchaseLabour</th>
                                                <th>PurchaseWastage</th>
                                                <th>SaleWastage</th>
                                                <th>Location</th>
                                                <th>GroupJob</th>
                                                <th>SalesLabour</th>
                                                <th>SalesLabourOn</th>
                                                <th>SaleRate</th>
                                                <th>SaleAmount</th>
                                                <th>OldTag</th>
                                                <th>PurchaseMRP</th>
                                                <th>SaleMRP</th>
                                                <th>JewellerySize</th>
                                                <th>PackageWt</th>
                                                <th>JobReferenceno</th>
                                                <th>HSNType</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {
                                                result2?.map((r, i) => (
                                                    <tr key={i}>
                                                        <td></td>
                                                        <td></td>
                                                        <td>{String(result?.header?.InvoiceNo ?? '').toLowerCase()}</td>
                                                        <td>{result?.header?.companyname}</td>
                                                        <td></td>
                                                        <td>{r?.job?.SrJobno}</td>
                                                        <td>{r?.job?.designno}</td>
                                                        <td>{r?.main ? r?.job?.BrandName : ''}</td>
                                                        <td>{r?.main ? r?.job?.Collectionname : ''}</td>
                                                        <td>{r?.main ? r?.job?.Categoryname : ''}</td>
                                                        <td>{r?.main ? String(r?.job?.Category_Prefix ?? '').replace(/\d+$/, '') : ''}</td>
                                                        <td>{r?.main ? r?.job?.SubCategoryname : ''}</td>
                                                        <td>{r?.main ? r?.job?.MasterManagement_producttypename : ''}</td>
                                                        <td></td>
                                                        <td>{r?.material}</td>
                                                        <td></td>
                                                        <td>{r?.a?.ShapeName}</td>
                                                        <td>{r?.a?.QualityName}</td>
                                                        <td>{r?.a?.Colorname}</td>
                                                        <td>{r?.kind === 'metal' ? '' : r?.a?.SizeName}</td>
                                                        <td></td>
                                                        <td>{r?.kind === 'metal' ? '' : r?.a?.Pcs}</td>
                                                        <td>{r?.wt?.toFixed(3)}</td>
                                                        <td>{r?.kind === 'metal' ? ((Number(r?.a?.SizeName) || 0) - (Number(r?.a?.metalWastage1) || 0)).toFixed(3) : ''}</td>
                                                        <td>{r?.a?.Supplier}</td>
                                                        <td>{r?.kind === 'misc' && r?.a?.ismiscwtaddingrossweight === 1 ? 1 : ''}</td>
                                                        <td>{(Number(r?.a?.Rate) || 0).toFixed(2)}</td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td>{r?.main ? (r?.job?.MakingChargeOnid === 3 ? 'Gross Wt' : 'Metal Wt') : ''}</td>
                                                        <td>{r?.main ? (Number(r?.job?.MaKingCharge_Unit) || 0).toFixed(2) : ''}</td>
                                                        <td>{r?.main ? (Number(r?.job?.Wastage) || 0).toFixed(3) : ''}</td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td>{(Number(r?.job?.NewMRP) || 0).toFixed(2)}</td>
                                                        <td></td>
                                                        <td></td>
                                                        <td></td>
                                                        <td>{r?.main ? (r?.job?.HSNNo || result?.header?.NameOfGoods) : ''}</td>
                                                    </tr>
                                                ))
                                            }
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </> : <p className="text-danger fs-2 fw-bold mt-5 text-center w-50 mx-auto">
                            {msg}
                        </p>
                    }
                </>
            }
        </>
    )
}

export default StockFormatExcel
