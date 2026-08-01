
using DocumentFormat.OpenXml.Drawing;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;


namespace LiveGenFormEngineServer.Services
{
    public class FormOperationsService
    {
        private readonly FormOperationsRepository _formOperationsRepository;
        private readonly PdfGenerationService _pdfGenerationService;
        string errorMessage = "";

        public FormOperationsService(FormOperationsRepository formOperationsRepository, PdfGenerationService pdfGenerationService)
        {
            _formOperationsRepository = formOperationsRepository;
            _pdfGenerationService = pdfGenerationService;

        }

        public async Task<List<Dictionary<string, object>>> ExecuteOperation(FormOperation formOperation)
        {
            return await _formOperationsRepository.ExecuteOperation(formOperation);
        }

        public async Task<List<Dictionary<string, object>>> GetByRecordForQr(FormOperation formOperation)
        {
            return await _formOperationsRepository.GetByRecordForQr(formOperation);
        }

        public async Task<object> UpdateFieldData(FormOperation formOperation)
        {
            return await _formOperationsRepository.UpdateFieldData(formOperation);
        }

        public async Task<List<Dictionary<string, object>>> LoadDropDownValues(LoadDropdown loadDropdown)
        {
            return await _formOperationsRepository.LoadDropDownValues(loadDropdown);
        }

        public async Task<List<Dictionary<string, object>>> LoadDropDownValuesForMobile(LoadDropdown loadDropdown)
        {
            return await _formOperationsRepository.LoadDropDownValuesForMobile(loadDropdown);
        }

        public async Task<List<Dictionary<string, object>>> GetTableColumnsNameForMobileOnEditList(string tableName)
        {
            return await _formOperationsRepository.GetTableColumnsNameForMobileOnEditList(tableName);
        }

        public async Task<List<Dictionary<string, object>>> ListOFAllFormsForMobile()
        {
            return await _formOperationsRepository.ListOFAllFormsForMobile();
        }

        public async Task<List<Dictionary<string, object>>> GetReportData(FormOperation formOperation)
        {

            return await _pdfGenerationService.GetReportData(formOperation.FormCode, formOperation.RecordId, formOperation.UserEmail, "QR");
        }

        public async Task<object> ExecuteOperationByLink(FormOperation formOperation)
        {
            return await _formOperationsRepository.ExecuteOperationByLink(formOperation);
        }

        public async Task<object> DeleteMultipleRecords(FormOperation formOperation)
        {
            return await _formOperationsRepository.DeleteMultipleRecords(formOperation);
        }

        
    }

}