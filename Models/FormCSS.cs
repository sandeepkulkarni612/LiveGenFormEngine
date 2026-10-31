namespace LiveGenFormEngineServer.Models
{
    public class FormCSS
    {
        public Int32 ID { get; set; }
        public string? ClientCode { get; set; }
        public string? FormName { get; set; }
        public string? MainForm { get; set; }
        public string? FormHeaderBackground { get; set; }
        public string? FormHeader { get; set; }
        public string? FormValidButtonActive { get; set; }
        public string? FormInValidButtonActive { get; set; }
        public string? BackgroundPannel { get; set; }
        public string? AddButton { get; set; }
        public string? SaveButton { get; set; }
        public string? UpdateButton { get; set; }
        public string? CloseButton { get; set; }
        public string? Table { get; set; }
        public string? TableHeader { get; set; }
        public string? RowHover { get; set; }
        public string? TableData { get; set; }
        public string? EditButton { get; set; }
        public string? ShareButton { get; set; }
        public string? EmailButton { get; set; }
        public string? CopyButton { get; set; }
        public string? DeleteButton { get; set; }
        public string? SendToMobileButton { get; set; }        
        public Guid? RecordID { get; set; }
        public string? FormCode { get; set; }
        public string? ExportToPDFButton { get; set; }
        public string? ExportToExcelButton { get; set; }
        public string? ExportToWordButton { get; set; }
        public string? GenerateQRButton { get; set; }
        public string? AddButtonText { get; set; }
        public string? SaveButtonText { get; set; }
        public string? UpdateButtonText { get; set; }
        public string? CancelButtonText { get; set; }
        public string? EditButtonText { get; set; }
        public string? ShareButtonText { get; set; }
        public string? EmailButtonText { get; set; }
        public string? CopyButtonText { get; set; }
        public string? DeleteButtonText { get; set; }
        public string? PDFButtonText { get; set; }
        public string? ExcelButtonText { get; set; }
        public string? WordButtonText { get; set; }
        public string? QrButtonText { get; set; }
        public string? Icon { get; set; }
        public string? ClientFormName { get; set; }
        public bool? FormActive { get; set; }
        public string? RoleName { get; set; }
        public bool? FormActiveForMobile { get; set; }
        public string? DataListColumnForMobileOnEdit { get; set; }
        public string? ExportToImageButton { get; set; }
        public string? ExportToRTFButton { get; set; }
        public string? ImageButtonText { get; set; }
        public string? RTFButtonText { get; set; }
        public string? CreatedDate { get; set; }
        public string? Information { get; set; }
        public string? FormInformation { get; set; }
        public string? FormReportNote { get; set; }
        public string? FormReportDescription { get; set; }
        public int? Sortorder { get; set; }
        public string? Group { get; set; }

        //For Error Handling
        public bool? isError { get; set; }
        public string? errorCode { get; set; }
        public string? errorMessage { get; set; }
    }
}
