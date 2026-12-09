"use client";

import axios from "axios";
import dayjs from "dayjs";
import jsPDF from "jspdf";
import Tippy from "@tippyjs/react";
import html2canvas from "html2canvas-pro";

import { QRCode } from "react-qrcode-logo";
import { useEffect, useState } from "react";
import { Badge, Tooltip } from "@/components/Elements";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ApiEndpoints, DerivedModules, Messages } from "@/utilities/constants";
import { ComboBox2, DatePicker, TextArea, TextInput } from "@/components/Inputs";
import { getFinancialYearByDateForRv, getFinancialYearForRv, MyGlobal } from "@/utilities/global";
import { faBank, faCalendar, faChevronLeft, faCircleMinus, faHashtag, faIndianRupee, faListCheck, faMinusCircle, faPlusCircle, faTasks } from "@fortawesome/free-solid-svg-icons";

export default function NewRv({ project, reload, unmount }) {
	// Business Logic
	const today = new Date();
	const rvDueDate = new Date(today);
	rvDueDate.setDate(rvDueDate.getDate() + 7);

	const [api, setApi] = useState({
		clients: [],
		companies: [],
		rv: [],
	});

	const [loading, setLoading] = useState({
		addRv: false,
		downloadPdf: false,
		supportData: false,
	});

	const [main, setMain] = useState({
		bank: {
			accountNumber: "",
			accountType: "",
			id: "",
			ifsc: "",
			list: [],
			name: "",
			upiId: "",
		},
		financialYear: getFinancialYearForRv(),
		rvDate: new Date(),
		rvDueDate: rvDueDate,
		rvId: 0,
		rvNumber: 0,
		firm: {
			address: "",
			id: "",
			name: "",
			termsConditions: "",
			initials: "",
		},
		showClientNameInsteadOfCompany: false,
		particulars: [
			{
				amount: "",
				particulars: project.sub_project_name,
				professionalService: project.main_project_name,
				rowId: 0,
			},
		],
		totalAmountReceived: 0,
		totalExpenses: 0,
		transactions: [],
	});

	const totalParticularsAmount = main.particulars.reduce((pv, cv) => pv + Number(cv.amount), 0);
	const totalPendingAmount = Math.abs(totalParticularsAmount - main.totalAmountReceived);
	const finalPendingAmount = `${String.fromCharCode(8377)} ${MyGlobal.ThousandSeparator(totalPendingAmount)}`;

	const generateButtonStyle = loading.downloadPdf ? "opacity-50 pointer-events-none" : "opacity-100 pointers-events-auto";
	const generateButton = `primary-button-condensed ${generateButtonStyle}`;

	// Functions
	async function addRv() {
		try {
			const customId = `R${main.firm.initials}/${main.financialYear}/${main.rvId}`;

			const body = {
				amount: totalParticularsAmount,
				amountPending: totalPendingAmount,
				amountReceived: main.totalAmountReceived,
				bankId: main.bank.id,
				customId,
				clientId: project.client_id,
				dueDate: main.rvDueDate,
				particulars: main.particulars,
				projectId: project.id,
				receiptDate: main.rvDate,
			};

			const response = await axios.post(ApiEndpoints.Rv.AddRv, body, MyGlobal.GetHeaders());

			if (response.status === 200) {
				reload();

				MyGlobal.AddActivity(`Generated RV <b>${customId}</b> for <b>${project.id}</b>`, DerivedModules.NewRv);

				MyGlobal.ShowSuccessToast(Messages.RvAdded);
			} else {
				MyGlobal.ShowSuccessToast(Messages.SomeErrorOccurred);
			}
		} catch (error) {
			MyGlobal.HandleErrors(error, DerivedModules.NewRv);
		} finally {
			setLoading((s) => ({ ...s, downloadPdf: false }));
			unmount();
		}
	}

	function addRow() {
		const copy = [...main.particulars];

		let greatestId = copy.sort((a, b) => b.rowId - a.rowId).at(0).rowId;
		greatestId++;

		copy.push({
			amount: 0,
			particulars: "",
			professionalService: project.main_project_name,
			rowId: greatestId,
		});

		setMain((s) => ({ ...s, particulars: copy }));
	}

	function deleteRow(object) {
		const copy = [...main.particulars];
		const doesExist = copy.filter((f) => f.rowId == object.rowId);

		if (doesExist.length) {
			const revised = copy.filter((f) => f.rowId != object.rowId);
			setMain((s) => ({ ...s, particulars: revised }));
		}
	}

	function getClientDetails() {
		let name = "";

		const client = api?.clients?.find((f) => f.id == project?.client_id);
		if (typeof client === "object") name = `M/S ${client.name}`;

		return name;
	}

	function downloadPdf() {
		if (totalPendingAmount === 0 && totalParticularsAmount === 0 && main.totalAmountReceived === 0) {
			MyGlobal.ShowErrorToast("Cannot generate a reimbursement voucher of 0.");
		} else {
			setLoading((s) => ({ ...s, downloadPdf: true }));

			const fileName = `R${main.firm.initials}_${main.financialYear}_${main.rvId}_${getCompanyDetails().name}`;

			const pdf = new jsPDF("p", "mm", "a4", true);
			const rvBody = document.getElementById("rvBody");
			const pageHeight = pdf.internal.pageSize.getHeight();
			const marginBottom = 50;

			const originalStyle = {
				height: rvBody.style.height,
				overflow: rvBody.style.overflow,
			};

			rvBody.style.height = "auto";
			rvBody.style.overflow = "visible";
			document.getElementById("btnShowClientCompanyName").style.display = "none";

			html2canvas(rvBody, { scale: 2, scrollX: 0, scrollY: 0 })
				.then((c) => {
					const pdfWidth = pdf.internal.pageSize.getWidth() - 20;
					const imgHeight = (c.height * pdfWidth) / c.width;

					let yPosition = 10;
					let remainingHeight = imgHeight;
					let sourceY = 0;
					const canvasHeight = c.height;

					while (remainingHeight > 0) {
						const cropHeight = Math.min(pageHeight - marginBottom, remainingHeight);

						const croppedCanvas = document.createElement("canvas");
						croppedCanvas.width = c.width;
						croppedCanvas.height = cropHeight * (c.width / pdfWidth);

						const ctx = croppedCanvas.getContext("2d");
						ctx.drawImage(c, 0, sourceY, c.width, croppedCanvas.height, 0, 0, croppedCanvas.width, croppedCanvas.height);

						const croppedImgData = croppedCanvas.toDataURL("image/png", 1);
						pdf.addImage(croppedImgData, "PNG", 10, yPosition, pdfWidth, cropHeight, "", "FAST");

						remainingHeight -= cropHeight;
						sourceY += cropHeight * (canvasHeight / imgHeight);

						if (remainingHeight > 0) {
							pdf.addPage();
							yPosition = 10;
						}
					}

					pdf.save(`${fileName}.pdf`);

					const pdfBlob = pdf.output("blob");
					const formData = new FormData();
					formData.append("file", pdfBlob, `${fileName}.pdf`);

					document.getElementById("btnShowClientCompanyName").style.display = "block";

					return axios.post(ApiEndpoints.Rv.UploadRv, formData, {
						headers: { "Content-Type": "multipart/form-data" },
					});
				})
				.then(() => addRv())
				.finally(() => {
					rvBody.style.height = originalStyle.height;
					rvBody.style.overflow = originalStyle.overflow;
				});
		}
	}

	function getCompanyDetails() {
		const company = api.companies.find((f) => f.id == project.company_id);
		let object = { address: "", name: "" };

		if (typeof company === "object") {
			object.address = company.address;
			object.name = company.name;
		} else {
			const client = api.clients.find((f) => f.id == project.client_id);

			if (typeof client === "object") {
				object.name = `M/S ${client.name}`;
			}
		}

		return object;
	}

	function setBank(object) {
		setMain((s) => ({
			...s,
			bank: {
				id: object.id,
				list: object.list,
				name: object.name,
				upiId: object.upi_id,
			},
		}));
	}

	function setInputs(key, value) {
		if (key == "rvDate") {
			const newDueDate = new Date(value);
			newDueDate.setDate(newDueDate.getDate() + 7);

			setMain((s) => ({ ...s, rvDueDate: newDueDate, rvDate: value }));
		} else if (key == "rvDueDate") {
			setMain((s) => ({ ...s, rvDueDate: value }));
		} else if (key == "termsConditions") {
			setMain((s) => ({ ...s, firm: { ...s.firm, termsConditions: value } }));
		} else {
			setMain((s) => ({ ...s, [key]: value }));
		}
	}

	function setParticulars(key, rowId, value) {
		const copy = [...main.particulars];
		const object = copy.filter((f) => f.rowId == rowId);

		if (object.length) {
			const index = copy.findIndex((f) => f.rowId == rowId);
			const _object = copy.at(index);

			_object[key] = key == "amount" ? Number(value) : value;

			const revised = copy.filter((f) => f.rowId != rowId);
			revised.push(_object);

			setMain((s) => ({ ...s, particulars: revised }));
		}
	}

	async function setSupportData() {
		try {
			setLoading((s) => ({ ...s, supportData: true }));

			const response = await axios.get(ApiEndpoints.Rv.GetNewRvSupportData, MyGlobal.GetHeaders({ projectId: project.id }));

			if (response.status === 200) {
				const firmObj = {
					address: "",
					id: "",
					name: "",
					termsConditions: "",
					initials: "",
				};

				const bankObj = {
					accountNumber: "",
					accountType: "",
					id: "",
					ifsc: "",
					name: "",
					upiId: "",
				};

				const firm = response.data.firms.find((f) => f.id == project.firm_id);

				if (typeof firm === "object") {
					firmObj.address = firm.address;
					firmObj.id = firm.id;
					firmObj.name = firm.name;
					firmObj.termsConditions = firm.terms_conditions;
					firmObj.initials = "R" + firm.initials;
				}

				const bank = response.data.banks.find((f) => f.firm_id == firmObj.id);

				if (typeof bank === "object") {
					bankObj.accountNumber = bank.account_number;
					bankObj.accountType = bank.account_type;
					bankObj.id = bank.id;
					bankObj.ifsc = bank.ifsc;
					bankObj.name = bank.name;
					bankObj.upiId = bank.upi_id;
				}

				let totalExpenses = response.data.tasks.reduce((pv, cv) => {
					return pv + Number(cv.expense);
				}, 0);

				totalExpenses = response.data.expenses.reduce((pv, cv) => {
					return pv + Number(cv.expense);
				}, 0);

				let totalAmountReceived = 0;

				const transactions = response.data.transactions.map((m) => {
					totalAmountReceived += Number(m.amount);

					let source = "";

					const getSource = MyGlobal.GetRevisedPaymentSourceList(response.data.banks).find((f) => f.id === m.source);

					if (typeof getSource === "object") {
						source = getSource.name;
					}

					return {
						...m,
						entry_at: dayjs(m.entry_at).format("DD MMMM, YYYY"),
						source,
					};
				});

				setApi({
					clients: response.data.clients,
					companies: response.data.companies,
					rv: response.data.rv,
				});

				let particulars = response.data.tasks.map((m, i) => {
					return {
						amount: Number(m.expense),
						particulars: m.task,
						professionalService: project.main_project_name,
						rowId: i,
					};
				});

				particulars = response.data.expenses.map((m, i) => {
					return {
						amount: Number(m.expense),
						particulars: m.description,
						professionalService: project.main_project_name,
						rowId: i,
					};
				});

				console.log(firmObj.name, response.data.rv, DerivedModules.NewRv, firmObj);

				setMain((s) => ({
					...s,
					bank: {
						...s.bank,
						accountNumber: bankObj.accountNumber,
						accountType: bankObj.accountType,
						id: bankObj.id,
						ifsc: bankObj.ifsc,
						name: bankObj.name,
						upiId: bankObj.upiId,
					},
					firm: firmObj,
					particulars,
					rvId: MyGlobal.MakeNewInvoiceId(firmObj.name, response.data.rv, DerivedModules.NewRv, firmObj),
					totalAmountReceived,
					totalExpenses,
					transactions,
				}));
			}
		} catch (error) {
			MyGlobal.HandleErrors(error, DerivedModules.NewRv);
		} finally {
			setLoading((s) => ({ ...s, supportData: false }));
		}
	}

	// UI Components

	// UI Input Fields
	function uiInputBank() {
		return <ComboBox2 allowCreatingNewItem={false} comparingValue1="name" comparingValue2={main.bank.name} displayValue="name" filteredData={main.bank.list} hasDataObject icon={faBank} isReadOnly={false} label="Bank" onChange={(e) => setBank(e)} onClick={() => { }} onInputChange={() => { }} onKeyPress={() => { }} searchedItem="" tabIndex={5} value={main.bank.name} width="w-full" />;
	}

	function uiInputFields() {
		return (
			<div className="flex w-1/2 h-full justify-center items-center">
				<div className="flex flex-col w-full h-full px-4 py-2 space-y-1 justify-start items-center overflow-y-auto scrollbar-gutter bg-white">
					<div className="flex w-full px-5 space-x-5 justify-between items-center">
						{uiInputFinancialYear()}
						{uiInputRvId()}
					</div>
					<div className="flex w-full px-5 space-x-5 justify-between items-center">
						{uiInputRvDate()}
						{uiInputRvDueDate()}
					</div>
					<div className="flex w-full px-5 space-x-5 justify-between items-center">{uiInputBank()}</div>
					<div className="flex flex-col w-full px-7 justify-between items-center">{uiInputParticularsRows()}</div>
					<div className="flex w-full px-5 justify-center items-center">{uiInputTermsConditions()}</div>
				</div>
			</div>
		);
	}

	function uiInputFinancialYear() {
		return (
			<TextInput
				icon={faCalendar}
				label="Financial Year"
				maxLength={7}
				onChange={(e) => {
					setMain((s) => ({ ...s, rvId: MyGlobal.MakeNewInvoiceId(main.firm.name, api.rv, DerivedModules.NewRv, main.firm, e.target.value), financialYear: e.target.value }));
				}}
				onKeyPress={(e) => !MyGlobal.HasNumbers(e.key) && e.preventDefault()}
				tabIndex={1}
				value={main.financialYear}
				width="w-full"
			/>
		);
	}

	function uiInputRvDate() {
		return (
			<DatePicker
				icon={faCalendar}
				label="RV Date"
				onChange={(e) => {
					setMain((s) => ({
						...s,
						rvId: MyGlobal.MakeNewInvoiceId(main.firm.name, api.rv, DerivedModules.NewRv, main.firm, getFinancialYearByDateForRv(e)),
						financialYear: getFinancialYearByDateForRv(e),
						rvDate: e,
					}));
				}}
				tabIndex={1}
				value={main.rvDate}
				width="w-full"
			/>
		);
	}

	function uiInputRvDueDate() {
		return <DatePicker icon={faCalendar} label="Due Date" onChange={(e) => setInputs("rvDueDate", e)} tabIndex={2} value={main.rvDueDate} width="w-full" />;
	}

	function uiInputRvId() {
		return <TextInput icon={faHashtag} label="ID" maxLength={5} onChange={(e) => setInputs("rvId", e.target.value)} onKeyPress={(e) => !MyGlobal.HasNumbers(e.key) && e.preventDefault()} tabIndex={2} value={main.rvId} width="w-full" />;
	}

	function uiInputParticulars(object) {
		return <TextInput icon={faTasks} id={`particulars${object.rowId}`} label="Particulars" onChange={(e) => setParticulars("particulars", object.rowId, e.target.value)} onKeyPress={() => { }} tabIndex={object.rowId} value={object.particulars} width="w-full" />;
	}

	function uiInputAmount(object) {
		return <TextInput icon={faIndianRupee} id={`amount${object.rowId}`} label="Amount" onChange={(e) => setParticulars("amount", object.rowId, e.target.value)} onKeyPress={(e) => !MyGlobal.HasNumbers(e.key) && e.preventDefault()} tabIndex={object.rowId} value={object.amount} width="w-full" />;
	}

	function uiInputParticularsRows() {
		return main.particulars
			.sort((a, b) => a.rowId - b.rowId)
			.map((m, i) => {
				const showAddButton = i == main.particulars.length - 1 ? "visible" : "invisible";
				const showDeleteButton = main.particulars.length > 1 ? "visible" : "invisible";

				const addButtonWrapper = `flex w-fit h-[55px] justify-center items-center ${showAddButton}`;
				const deleteButtonWrapper = `flex w-fit h-[55px] justify-center items-center ${showDeleteButton}`;

				const reverseButtons = main.particulars.length > 1 ? "flex-row" : "flex-row-reverse";
				const buttonsWrapper = `flex ${reverseButtons} w-fit space-x-3 justify-center items-end`;

				return (
					<div className="flex w-full space-x-3 justify-between items-end" key={m.rowId}>
						<div className="flex w-fit h-10 justify-center items-start">
							<Badge value={i + 1} />
						</div>
						{uiInputParticulars(m)}
						{uiInputAmount(m)}
						<div className={buttonsWrapper}>
							<div className={addButtonWrapper}>
								<FontAwesomeIcon className="cursor-pointer green-text" icon={faPlusCircle} onClick={() => addRow()} size="lg" />
							</div>
							<div className={deleteButtonWrapper}>
								<FontAwesomeIcon className="cursor-pointer red-text" icon={faMinusCircle} onClick={() => deleteRow(m)} size="lg" />
							</div>
						</div>
					</div>
				);
			});
	}

	function uiInputTermsConditions() {
		let termsConditions = "";
		let termsConditionsLength = "";

		if (typeof main.firm.termsConditions === "string") {
			termsConditions = main.firm.termsConditions.replace(/\\n/g, "\n");
			termsConditionsLength = termsConditions.split("\n").length;
		}

		return <TextArea icon={faListCheck} label="Terms & Conditions" onChange={(e) => setInputs("termsConditions", e.target.value)} onKeyDown={() => { }} rows={termsConditionsLength + termsConditionsLength} tabIndex={9} value={termsConditions} width="w-full" />;
	}

	// UI RV Sheet
	function uiBank() {
		const label = "flex w-1/2 justify-start items-center font-regular-10";
		const value = `flex w-1/2 justify-start items-center font-semibold-10`;

		return (
			<div className="flex flex-col w-[calc(100%-170px)] p-3 justify-center items-center rounded logo-green-border logo-green-background-transparent-01">
				<span className="w-full text-left font-medium-12 logo-green-text">Bank Details</span>
				<div className="flex w-full justify-between items-center text-black">
					<span className={label}>Account Name</span>
					<span className={value}>{main.firm.name}</span>
				</div>
				<div className="flex w-full justify-between items-center">
					<span className={label}>Account Number</span>
					<span className={value}>{main.bank.accountNumber}</span>
				</div>
				<div className="flex w-full justify-between items-center">
					<span className={label}>Account Type</span>
					<span className={value}>{main.bank.accountType}</span>
				</div>
				<div className="flex w-full justify-between items-center">
					<span className={label}>Bank Name</span>
					<span className={value}>{main.bank.name}</span>
				</div>
				<div className="flex w-full justify-between items-center">
					<span className={label}>IFSC</span>
					<span className={value}>{main.bank.ifsc}</span>
				</div>
			</div>
		);
	}

	function uiBilledBy() {
		const { address, name } = main.firm;

		let _address = "";

		if (address) {
			_address = address.length > 95 ? `${address.substring(0, 95)}...` : address;
		}

		return (
			<div className="flex flex-col w-full h-33.75 p-3 justify-start items-center rounded logo-green-border logo-green-background-transparent-01 text-black">
				<span className="w-full text-left font-medium-12 logo-green-text">Raised By</span>
				<span className="w-full text-left font-medium-14">{name}</span>
				<span className="w-full text-left font-regular-10">
					<Tippy content={<Tooltip text={address} />} placement="bottom">
						<span>{_address}</span>
					</Tippy>
				</span>
			</div>
		);
	}

	function uiBilledTo() {
		const { address, name } = getCompanyDetails();

		let _address = "";

		if (address) {
			_address = address.length > 95 ? `${address.substring(0, 95)}...` : address;
		}

		const selectedClientName = getClientDetails();

		return (
			<div className="flex flex-col w-full h-33.75 p-3 justify-start items-center rounded logo-green-border logo-green-background-transparent-01">
				<div className="flex w-full space-x-2 items-baseline">
					<span className="text-left font-medium-12 logo-green-text">Reimbursing Party</span>
					<button id="btnShowClientCompanyName" className="cursor-pointer border-none italic! text-xs text-blue-500" onClick={() => setMain((s) => ({ ...s, showClientNameInsteadOfCompany: !s.showClientNameInsteadOfCompany }))}>{main.showClientNameInsteadOfCompany ? "Show Company Name" : "Show Client Name"}</button>
				</div>
				<span className="w-full text-left font-medium-14">{name === "null" ? "" : main.showClientNameInsteadOfCompany ? selectedClientName : name}</span>
				<span className="w-full text-left font-regular-10">
					<Tippy content={<Tooltip text={_address} />} placement="bottom">
						<span>{_address}</span>
					</Tippy>
				</span>
			</div>
		);
	}

	function uiParticularsHeaders() {
		return (
			<div className="flex flex-col w-full justify-center items-start">
				<div className="flex w-full h-8 justify-between items-center rounded-tr rounded-tl font-regular-10 text-white logo-green-background">
					<span className="flex w-2/5 justify-center items-center">Professional Service</span>
					<span className="flex w-2/5 justify-center items-center">Particulars</span>
					<span className="flex w-1/5 justify-center items-center">Amount</span>
				</div>
			</div>
		);
	}

	function uiParticularsRows() {
		return main.particulars.map((m) => {
			return (
				<div className="flex flex-col w-full justify-center items-start">
					<div className="flex w-full justify-between items-center rounded-br rounded-bl font-regular-10 text-black full-border logo-green-background-transparent-01 no-top-border">
						<span className="flex w-2/5 h-14 justify-center items-center">{m.professionalService}</span>
						<span className="flex w-2/5 h-14 justify-center items-center">{m.particulars}</span>
						<span className="flex w-1/5 h-14 justify-center items-center">{m.amount}</span>
					</div>
				</div>
			);
		});
	}

	function uiQrCode() {
		const qrCodeContent = `upi://pay?pa=${main.bank.upiId}&am=${totalPendingAmount}&cu=INR`;

		return (
			<div className="flex w-1/5 pt-2 justify-end items-center">
				<QRCode quietZone={0} value={qrCodeContent} />
			</div>
		);
	}

	function uiRv() {
		const rvDate = dayjs(main.rvDate).format("DD-MM-YYYY");
		const rvDueDate = dayjs(main.rvDueDate).format("DD-MM-YYYY");

		return (
			<div className="flex flex-col w-full space-y-1 justify-start items-center">
				<span className="w-full text-left font-medium-16 logo-green-text">Reimbursement Voucher</span>
				<div className="flex w-full justify-start items-center">
					<span className="w-2/5 font-regular-10 gray-text">RV</span>
					<div className="flex w-3/5 space-x-1 font-medium-10 black-text">
						<span>{main.firm.initials}</span>
						<span>/</span>
						<span>{main.financialYear}</span>
						<span>/</span>
						<span>{main.rvId}</span>
					</div>
				</div>
				<div className="flex w-full justify-start items-center">
					<span className="w-2/5 font-regular-10 gray-text">RV Date</span>
					<span className="flex w-3/5 font-medium-10">{rvDate}</span>
				</div>
				<div className="flex w-full justify-start items-center">
					<span className="w-2/5 font-regular-10 gray-text">RV Due Date</span>
					<span className="flex w-3/5 font-medium-10">{rvDueDate}</span>
				</div>
				<div className="flex w-full justify-start items-center">
					<span className="w-2/5 font-regular-10 gray-text">Bank</span>
					<span className="flex w-3/5 font-medium-10 black-text">{main.bank.name}</span>
				</div>
			</div>
		);
	}

	function uiRvSheet() {
		let imageSource = "../logo.png";

		if (main.firm.id === "AC03") {
			imageSource = "../cs.png";
		}

		if (main.firm.id === "AC05") {
			imageSource = "../asurvyn.png";
		}

		return (
			<div className="flex w-1/2 h-full justify-center items-center" id="rvWrapper">
				<div className="flex flex-col w-full h-full px-4 py-2 space-y-4 justify-start items-center overflow-y-auto bg-white" id="rvBody">
					<div className="flex w-full justify-between items-center bg-white">
						{uiRv()}
						<div className="flex w-full justify-end items-center">
							<img src={imageSource} width={main.firm.id === "AC05" ? 134 : 55} height={main.firm.id === "AC05" ? 101 : 75} />
						</div>
					</div>
					<div className="flex w-full space-x-5 justify-between items-start">
						{uiBilledBy()}
						{uiBilledTo()}
					</div>
					<div className="flex flex-col w-full justify-between items-center">
						{uiParticularsHeaders()}
						{uiParticularsRows()}
					</div>
					<div className="flex w-full h-full space-x-2.5 justify-between items-end">
						{uiBank()}
						{uiQrCode()}
					</div>
					{uiTotalAmount()}
					<div className="flex w-full h-full justify-between items-end">{uiDisclaimer()}</div>
					<div className="flex w-full h-full justify-between items-end">{uiTermsAndConditions()}</div>
					{main.transactions.length > 0 && (
						<div className="flex flex-col w-full h-full justify-between items-center rounded shadow full-border">
							<div className="flex w-full h-full justify-between items-center bottom-border">{uiTransactionHistoryHeaders()}</div>
							<div className="flex flex-col w-full h-full justify-between items-center">{uiTransactionHistory()}</div>
						</div>
					)}
				</div>
			</div>
		);
	}

	function uiDisclaimer() {
		return <div className="flex w-full p-2 justify-center items-center rounded font-medium-12 red-text red-border red-background-transparent-01">DO NOT DEDUCT TDS ON REIMBURSEMENT VOUCHER</div>;
	}

	function uiTermsAndConditions() {
		let termsConditions = "";

		if (typeof main.firm.termsConditions === "string") {
			termsConditions = main.firm.termsConditions.split("\\n").map((m, i) => (
				<span className="whitespace-pre-line" key={i}>
					{m}
				</span>
			));
		}

		return (
			<div className="flex flex-col w-full space-y-px justify-start items-center">
				<span className="w-full text-left font-medium-14 logo-green-text">Terms and Conditions</span>
				<span className="flex flex-col w-full justify-center items-start font-regular-10">{termsConditions}</span>
			</div>
		);
	}

	function uiTransactionHistory() {
		return main.transactions.map((m, i) => {
			const bottomBorder = i == main.transactions.length - 1 ? "" : "bottom-border";
			const wrapper = `flex w-full justify-center items-center ${bottomBorder} font-regular-11`;

			return (
				<div className={wrapper} key={i}>
					<div className="flex w-1/3 py-2 justify-center items-center">{m.entry_at}</div>
					<div className="flex w-1/3 justify-center items-center">{m.amount}</div>
					<div className="flex w-1/3 justify-center items-center">{m.source}</div>
				</div>
			);
		});
	}

	function uiTransactionHistoryHeaders() {
		return ["Payment Received On", "Payment Amount", "Payment Via"].map((m, i) => {
			return (
				<span className="flex w-full py-2 justify-center items-center font-semibold-11 primary-text" key={i}>
					{m}
				</span>
			);
		});
	}

	function uiTotalAmount() {
		return (
			<div className="flex flex-col w-full justify-center items-center">
				<div className="flex w-full pt-1 justify-between items-center font-medium-16">
					<span className="w-1/2 text-left text-black">RV Amount</span>
					<span className="w-1/2 text-right black-text">{MyGlobal.ThousandSeparator(totalParticularsAmount)}</span>
				</div>
				<div className="flex w-full pt-1 justify-between items-center border-gray border-t-2 font-medium-12">
					<span className="w-1/2 space-x-2.5 text-left text-black">
						<FontAwesomeIcon icon={faCircleMinus} />
						<span>Amount Received</span>
					</span>
					<span className="w-1/2 text-right text-black">{MyGlobal.ThousandSeparator(main.totalAmountReceived)}</span>
				</div>
				<div className="flex w-full pt-1 justify-between items-center border-gray border-y-2 font-medium-16">
					<span className="w-1/2 text-left red-text">Total</span>
					<span className="w-1/2 text-right red-text">{finalPendingAmount}</span>
				</div>
			</div>
		);
	}

	// Hooks
	useEffect(() => {
		setSupportData();
	}, []);

	// Main UI
	return (
		<div className="flex flex-col w-full h-full justify-center items-center">
			<div className="flex w-full px-5 py-2.5 justify-between items-center bottom-border primary-light-background">
				<div className="flex w-full space-x-2.5 justify-start items-center">
					<FontAwesomeIcon className="pr-1 cursor-pointer black-text" icon={faChevronLeft} onClick={() => unmount()} />
					<div className="flex w-full justify-start items-center">
						<span className="view-heading">New RV</span>
					</div>
				</div>
			</div>
			<div className="flex w-full h-[calc(100vh-148px)] space-x-2.5 justify-between items-center overflow-y-auto contrast-background">
				{uiInputFields()}
				{uiRvSheet()}
			</div>
			<footer className="w-full dialog-footer">
				<button className={generateButton} onClick={() => downloadPdf()}>
					Generate
				</button>
			</footer>
		</div>
	);
}
