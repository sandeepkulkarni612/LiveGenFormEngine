using DocumentFormat.OpenXml.Drawing.Charts;
using DocumentFormat.OpenXml.Office.Word;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Utilities;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore.Metadata.Internal;
using Npgsql;
using NpgsqlTypes;
using PdfSharp.Pdf;
using PdfSharp.Pdf.IO;
using PdfSharp.Snippets.Drawing;
using QuestPDF.Companion;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using System.Collections.Generic;
using System.Data;
using System.Diagnostics;
using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Web.Services.Description;



namespace LiveGenFormEngineServer.Services
{

    public class PdfGenerationService
    {
        private readonly string _connectionString;
        string _tableName;
        string _formCode;
        string _recordId;
        string _action;
        string _clientCode;
        string _userEmail;
        string _fromDate;
        string _toDate;

        string _imageRecordId;
        string _imageColumnName;
        string _reportRecordId;
        int counter = 0;
        string _uploadDirectory;
        string _clientIcons;
        string _tempFilesRoot;
        List<Dictionary<string, object>> documentData;
        List<Dictionary<string, object>> pdfFiles;
        List<Dictionary<string, object>> signatureData = new();
        List<Dictionary<string, object>> matrixData = new();
        string fileSecrateKey = String.Empty;
        string tempReportFolderName = String.Empty;
        string tempFilePath = String.Empty;
        PgSqlQueryExecutor _pgSqlQueryExecutor;
        FileUploadService _fileUploadService;
        ClientHelperUitilityService _clientHelperUitilityService;
        IHttpContextAccessor _httpContextAccessor;
        FormFieldOptionResolverService _optionResolver;
        List<Dictionary<string, object>> userDetails = new();
        List<Dictionary<string, object>> clientDetails = new();
        List<Dictionary<string, object>> recordDetails = new();
        string _reportPageOrientation = "Portrait";
        string _reportHeaderBackground = "#BDBDBD";
        string _reportOrganizationNameColor = "#E53935";
        string _reportHeaderTextColor = "#1976D2";
        string _reportHeaderContactColor = "#212121";
        string _reportTitleColor = "#2196F3";
        string _reportTitleBackground = "#BDBDBD";
        string _reportContentBackground = "#EEEEEE";
        string _reportTableHeaderBackground = "#EEEEEE";
        string _reportTableHeaderTextColor = "#000000";
        string _reportBorderColor = "#E0E0E0";
        string _reportBodyTextColor = "#000000";
        string _reportFooterBackground = "#BDBDBD";
        string _reportFooterTextColor = "#B71C1C";


        public PdfGenerationService(SqlConnectionService sqlConnectionService, AppSettingUtilityService appSettingUtilityService, FileUploadService fileUploadService,
            AppSettingUtilityService filePathUtilityService, PgSqlQueryExecutor pgSqlQueryExecutor, ClientHelperUitilityService clientHelperUitilityService,
            IHttpContextAccessor httpContextAccessor, FormFieldOptionResolverService optionResolver)
        {
            QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;
            //ExcelPackage.License = new EPPlusLicenseContext(LicenseContext.NonCommercial);

            //  ExcelPackage.LicenseContext = LicenseContext.NonCommercial;
            _connectionString = sqlConnectionService.GetConnectionString();
            this.fileSecrateKey = filePathUtilityService.GetJwtSecretKey();// "shri-mahalaxmi-prasnna";
            this._uploadDirectory = appSettingUtilityService.GetFileUploadPath();
            this._clientIcons = appSettingUtilityService.GetClientIconsPath();
            this._tempFilesRoot = appSettingUtilityService.GetTempFilesPath();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _fileUploadService = fileUploadService;
            _clientHelperUitilityService = clientHelperUitilityService;
            _httpContextAccessor = httpContextAccessor;
            _optionResolver = optionResolver;

        }

        private bool IsIconAssetPath(string path)
        {
            if (string.IsNullOrWhiteSpace(path) || string.IsNullOrWhiteSpace(this._clientIcons))
                return false;

            try
            {
                var fullPath = Path.GetFullPath(path);
                var fullIconRoot = Path.GetFullPath(this._clientIcons);
                return fullPath.StartsWith(fullIconRoot, StringComparison.OrdinalIgnoreCase);
            }
            catch
            {
                return false;
            }
        }

        private static string GetDictStringValue(Dictionary<string, object> row, string key)
        {
            if (row == null || string.IsNullOrWhiteSpace(key))
                return string.Empty;

            foreach (var kv in row)
            {
                if (string.Equals(kv.Key, key, StringComparison.OrdinalIgnoreCase))
                    return kv.Value?.ToString() ?? string.Empty;
            }

            return string.Empty;
        }

        private static bool IsMissingRawValue(string value)
        {
            return string.IsNullOrWhiteSpace(value)
                   || string.Equals(value, "null", StringComparison.OrdinalIgnoreCase)
                   || string.Equals(value, "undefined", StringComparison.OrdinalIgnoreCase);
        }

        private static JsonElement? ParseNestedJsonRoot(string jsonRaw)
        {
            if (string.IsNullOrWhiteSpace(jsonRaw)) return null;

            try
            {
                using var doc = JsonDocument.Parse(jsonRaw);
                return doc.RootElement.Clone();
            }
            catch
            {
                return null;
            }
        }

        private static bool TryGetNestedScalarValue(JsonElement node, string fieldName, out string value)
        {
            value = string.Empty;

            if (string.IsNullOrWhiteSpace(fieldName))
                return false;

            if (node.ValueKind == JsonValueKind.Object)
            {
                foreach (var prop in node.EnumerateObject())
                {
                    if (string.Equals(prop.Name, fieldName, StringComparison.OrdinalIgnoreCase))
                    {
                        if (prop.Value.ValueKind == JsonValueKind.Null || prop.Value.ValueKind == JsonValueKind.Undefined)
                            return false;

                        if (prop.Value.ValueKind == JsonValueKind.String)
                        {
                            value = prop.Value.GetString() ?? string.Empty;
                            return true;
                        }

                        if (prop.Value.ValueKind == JsonValueKind.Number ||
                            prop.Value.ValueKind == JsonValueKind.True ||
                            prop.Value.ValueKind == JsonValueKind.False)
                        {
                            value = prop.Value.ToString();
                            return true;
                        }
                    }
                }

                foreach (var prop in node.EnumerateObject())
                {
                    if (TryGetNestedScalarValue(prop.Value, fieldName, out value))
                        return true;
                }
            }
            else if (node.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in node.EnumerateArray())
                {
                    if (TryGetNestedScalarValue(item, fieldName, out value))
                        return true;
                }
            }

            return false;
        }

        private string ResolveEncryptedUploadedFilePath(string azureFileName, string uploadPathFromRecord)
        {
            var candidateRoots = new List<string>();

            if (!string.IsNullOrWhiteSpace(uploadPathFromRecord))
                candidateRoots.Add(uploadPathFromRecord);

            if (!string.IsNullOrWhiteSpace(_uploadDirectory))
                candidateRoots.Add(_uploadDirectory);

            var distinctRoots = candidateRoots
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(r =>
                {
                    var normalized = (r ?? string.Empty).Trim();
                    if (!Path.IsPathRooted(normalized))
                        normalized = Path.GetFullPath(normalized);
                    return normalized;
                })
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var fileName = Path.GetFileName(azureFileName) ?? string.Empty;
            var baseName = Path.GetFileNameWithoutExtension(fileName) ?? string.Empty;

            var candidateEncryptedNames = new[]
            {
                fileName,
                fileName + ".aes",
                baseName + ".aes"
            }
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

            foreach (var root in distinctRoots)
            {
                foreach (var candidateName in candidateEncryptedNames)
                {
                    var exactPath = Path.Combine(root, candidateName);
                    if (File.Exists(exactPath))
                        return exactPath;
                }

                if (!Directory.Exists(root))
                    continue;

                var expectedNames = new[]
                {
                    fileName.ToLowerInvariant(),
                    (fileName + ".aes").ToLowerInvariant(),
                    (baseName + ".aes").ToLowerInvariant()
                };

                var matchedEncrypted = Directory
                    .EnumerateFiles(root, "*.aes", SearchOption.TopDirectoryOnly)
                    .FirstOrDefault(file =>
                    {
                        var name = Path.GetFileName(file).ToLowerInvariant();
                        if (expectedNames.Contains(name))
                            return true;

                        return !string.IsNullOrWhiteSpace(baseName) &&
                               (name.StartsWith((baseName + "_").ToLowerInvariant(), StringComparison.Ordinal)
                                || name.StartsWith(baseName.ToLowerInvariant(), StringComparison.Ordinal));
                    });

                if (!string.IsNullOrWhiteSpace(matchedEncrypted))
                    return matchedEncrypted;
            }

            if (distinctRoots.Count > 0)
                return Path.Combine(distinctRoots[0], fileName + ".aes");

            return Path.Combine(_uploadDirectory ?? string.Empty, fileName + ".aes");
        }

        private string ResolvePlainUploadedFilePath(string azureFileName, string uploadPathFromRecord)
        {
            var candidateRoots = new List<string>();

            if (!string.IsNullOrWhiteSpace(uploadPathFromRecord))
                candidateRoots.Add(uploadPathFromRecord);

            if (!string.IsNullOrWhiteSpace(_uploadDirectory))
                candidateRoots.Add(_uploadDirectory);

            var distinctRoots = candidateRoots
                .Where(r => !string.IsNullOrWhiteSpace(r))
                .Select(r =>
                {
                    var normalized = (r ?? string.Empty).Trim();
                    if (!Path.IsPathRooted(normalized))
                        normalized = Path.GetFullPath(normalized);
                    return normalized;
                })
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var fileName = Path.GetFileName(azureFileName) ?? string.Empty;
            var baseName = Path.GetFileNameWithoutExtension(fileName) ?? string.Empty;

            var candidateNames = new[]
            {
                fileName,
                baseName
            }
            .Where(n => !string.IsNullOrWhiteSpace(n))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

            foreach (var root in distinctRoots)
            {
                foreach (var candidateName in candidateNames)
                {
                    var exactPath = Path.Combine(root, candidateName);
                    if (File.Exists(exactPath))
                        return exactPath;
                }
            }

            if (distinctRoots.Count > 0)
                return Path.Combine(distinctRoots[0], fileName);

            return Path.Combine(_uploadDirectory ?? string.Empty, fileName);
        }

        private string ResolveRenderableFilePath(string sourcePath, string tempFolderGuid)
        {
            // Icons are static assets and are never encrypted.
            if (IsIconAssetPath(sourcePath))
                return sourcePath;

            // Uploaded documents/photos are encrypted on disk and must be decrypted for rendering.
            return AESFileEncryptionUtilityService.getDecryptedFileFullPath(sourcePath, this.fileSecrateKey, tempFolderGuid, GetTempRootPath());
        }

        private string GetTempRootPath()
        {
            var tempRoot = _tempFilesRoot;
            if (string.IsNullOrWhiteSpace(tempRoot))
                tempRoot = Path.Combine(Path.GetTempPath(), "LiveGenFormEngine", "TempFiles");

            if (!Path.IsPathRooted(tempRoot))
                tempRoot = Path.Combine(Directory.GetCurrentDirectory(), tempRoot);

            return tempRoot;
        }

        private string ResolveDecryptedUploadedFilePath(Dictionary<string, object> fileRow, string tempFolderGuid)
        {
            var azureFileName = GetDictStringValue(fileRow, "AzureFileName");
            var uploadPath = GetDictStringValue(fileRow, "UploadPath");
            var originalFileName = GetDictStringValue(fileRow, "OriginalFileName");

            var encryptedPath = ResolveEncryptedUploadedFilePath(azureFileName, uploadPath);
            if (!string.IsNullOrWhiteSpace(encryptedPath) && File.Exists(encryptedPath))
            {
                var outputFileName = string.IsNullOrWhiteSpace(originalFileName)
                    ? Path.GetFileNameWithoutExtension(encryptedPath)
                    : Path.GetFileName(originalFileName);

                return AESFileEncryptionUtilityService.getDecryptedFileFullPathFromEncrypted(
                    encryptedPath,
                    this.fileSecrateKey,
                    tempFolderGuid,
                    outputFileName,
                    GetTempRootPath());
            }

            // Backward compatibility: some historical files may be stored as plain files.
            var plainPath = ResolvePlainUploadedFilePath(azureFileName, uploadPath);
            if (!string.IsNullOrWhiteSpace(plainPath) && File.Exists(plainPath))
                return plainPath;

            var fallbackOutputFileName = string.IsNullOrWhiteSpace(originalFileName)
                ? Path.GetFileNameWithoutExtension(encryptedPath)
                : Path.GetFileName(originalFileName);

            return AESFileEncryptionUtilityService.getDecryptedFileFullPathFromEncrypted(
                encryptedPath,
                this.fileSecrateKey,
                tempFolderGuid,
                fallbackOutputFileName,
                GetTempRootPath());
        }

        private async Task<(byte[]? FileBytes, string FileName, string ContentType)> GetDocumentBytesByFileRecordId(string formCode, string fileRecordId)
        {
            if (string.IsNullOrWhiteSpace(fileRecordId))
                return (null, string.Empty, string.Empty);

            try
            {
                var downloaded = await _fileUploadService.DownloadFileAsync(formCode, fileRecordId);
                if (downloaded == null || downloaded.Count == 0)
                    return (null, string.Empty, string.Empty);

                var row = downloaded[0];
                byte[]? fileBytes = null;
                if (row.ContainsKey("FileBytes") && row["FileBytes"] is byte[] bytes)
                    fileBytes = bytes;

                var fileName = GetDictStringValue(row, "DownloadFileName");
                var contentType = GetDictStringValue(row, "DownloadContentType");
                return (fileBytes, fileName, contentType);
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Failed to load file bytes by file record id: {ex.Message}");
                return (null, string.Empty, string.Empty);
            }
        }

        public async Task<(byte[] image, string filetype)> GenerateImage(string formCode, string formName, string recordId, string userEmail)
        {
            try
            {
                this._formCode = formCode;
                this._userEmail = userEmail;
                this._recordId = recordId;

                if (formName != null && recordId != null)
                {
                    // Initialise pdfFiles so ComposeMainContent can populate it with attached PDFs
                    this.pdfFiles = new List<Dictionary<string, object>>();
                    this.tempReportFolderName = Guid.NewGuid().ToString().ToUpper();

                    var document = Document.Create(container =>
                    {
                        container.Page(page =>
                        {
                            page.Margin(15);

                            // Add a border to the page
                            page.Background()
                                .Border(2)
                                .BorderColor(Colors.Grey.Darken2);

                            //  ------------- Header Content -----------------------
                            page.Header().Height(100).Background(Colors.Grey.Lighten1).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeHeader);

                            //  ------------- Main Content -----------------------
                            page.Content().Background(Colors.Grey.Lighten3).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeMainContent);

                            //  ------------- Footer Content -----------------------
                            page.Footer().Height(35).Background(Colors.Grey.Lighten1).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeFooter);
                        });
                    });

                    var images = document.GenerateImages();
                    var imageList = images.ToList();

                    // Collect attached PDF files (decrypted) to add into the zip
                    var attachedPdfs = new List<(string FileName, byte[] Bytes)>();
                    string tempFilePath = string.Empty;

                    if (this.pdfFiles != null && this.pdfFiles.Count > 0)
                    {
                        foreach (var data in this.pdfFiles)
                        {
                            var ext = Path.GetExtension(GetDictStringValue(data, "AzureFileName")).ToLowerInvariant();
                            if (ext != ".pdf")
                                continue;

                            try
                            {
                                var fileRecordId = GetDictStringValue(data, "RecordId");
                                var downloaded = await GetDocumentBytesByFileRecordId(this._formCode, fileRecordId);
                                if (downloaded.FileBytes != null && downloaded.FileBytes.Length > 0)
                                {
                                    var originalName = GetDictStringValue(data, "OriginalFileName");
                                    if (string.IsNullOrWhiteSpace(originalName))
                                        originalName = GetDictStringValue(data, "AzureFileName");
                                    if (string.IsNullOrWhiteSpace(originalName))
                                        originalName = downloaded.FileName;
                                    attachedPdfs.Add((Path.GetFileName(originalName), downloaded.FileBytes));
                                }
                            }
                            catch (Exception ex)
                            {
                                Debug.WriteLine($"Skipped zipped attachment PDF due to read/decrypt error: {ex.Message}");
                            }
                        }

                        // Clean up temp folder
                        if (!string.IsNullOrEmpty(tempFilePath) && File.Exists(tempFilePath))
                        {
                            string directoryPath = System.IO.Path.GetDirectoryName(tempFilePath);
                            if (!string.IsNullOrEmpty(directoryPath) && Directory.Exists(directoryPath))
                                Directory.Delete(directoryPath, true);
                        }
                    }

                    bool hasPdfs    = attachedPdfs.Count > 0;
                    bool multiPage  = imageList.Count > 1;

                    // Always return a zip when there are attached PDFs, or when there are multiple PNG pages
                    if (multiPage || hasPdfs)
                    {
                        using (var memoryStream = new MemoryStream())
                        {
                            using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, true))
                            {
                                // Add rendered PNG pages
                                for (int i = 0; i < imageList.Count; i++)
                                {
                                    var imageEntry = archive.CreateEntry($"Page_{i + 1}.png", System.IO.Compression.CompressionLevel.Fastest);
                                    using (var entryStream = imageEntry.Open())
                                    using (var imageStream = new MemoryStream(imageList[i]))
                                    {
                                        await imageStream.CopyToAsync(entryStream);
                                    }
                                }

                                // Add attached PDF files
                                var usedNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                                foreach (var (fileName, pdfBytes) in attachedPdfs)
                                {
                                    // Ensure unique entry names
                                    string entryName = fileName;
                                    int counter = 1;
                                    while (usedNames.Contains(entryName))
                                        entryName = $"{System.IO.Path.GetFileNameWithoutExtension(fileName)}_{counter++}{System.IO.Path.GetExtension(fileName)}";
                                    usedNames.Add(entryName);

                                    var pdfEntry = archive.CreateEntry(entryName, System.IO.Compression.CompressionLevel.Fastest);
                                    using (var entryStream = pdfEntry.Open())
                                    using (var pdfStream = new MemoryStream(pdfBytes))
                                    {
                                        await pdfStream.CopyToAsync(entryStream);
                                    }
                                }
                            }
                            return (memoryStream.ToArray(), "zip");
                        }
                    }
                    else
                    {
                        // Single PNG page, no attached PDFs
                        return (imageList.FirstOrDefault() ?? Array.Empty<byte>(), "png");
                    }
                }
                else
                {
                    return (Encoding.UTF8.GetBytes("Form name and table name is missing"), "Error");
                }
            }
            catch (Exception ex)
            {
                return (Encoding.UTF8.GetBytes(ex.Message), "Error");
            }
        }

        public async Task<byte[]> GenerateHtmlToPdfAsync()
        {
            var htmlContent = GenerateHtmlTemplate();

            var document = Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Margin(15);

                    //  ------------- Header Content -----------------------
                    page.Header().Height(100).Background(Colors.Grey.Lighten1).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeHeader);

                    //  ------------- Main Content -----------------------
                    page.Content().Background(Colors.Grey.Lighten3).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeMainContent);

                    //  ------------- Footer Content -----------------------
                    page.Footer().Height(35).Background(Colors.Grey.Lighten1).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeFooter);

                });
            });



            byte[] pdf = document.GeneratePdf();
            return await Task.FromResult(pdf);
        }


        public void GetAssignedValue(FormOperation _formOperation)
        {
            this._tableName = _formOperation.TableName;
            this._formCode = _formOperation.FormCode;
            this._recordId = _formOperation.RecordId;
            this._fromDate = _formOperation.FromDate;
            this._toDate = _formOperation.ToDate;
            this._action = _formOperation.Action;
            this._userEmail = _formOperation.UserEmail;
        }

        public async Task<byte[]> GeneratePdfAsync(FormOperation formOperation)
        {
            try
            {
                if (!string.IsNullOrWhiteSpace(formOperation.FormCode) &&
                    !string.IsNullOrWhiteSpace(formOperation.TableName) &&
                    !string.IsNullOrWhiteSpace(formOperation.RecordId))
                {
                    GetAssignedValue(formOperation);

                    await LoadReportStylesAsync();

                    bool isLandscape = string.Equals(_reportPageOrientation, "Landscape", StringComparison.OrdinalIgnoreCase);
                    // Ensure DocumentData and pdfFiles are initialized before document generation
                    if (this.documentData == null)
                        this.documentData = new List<Dictionary<string, object>>();

                    // Initialize pdfFiles to collect PDFs during rendering
                    this.pdfFiles = new List<Dictionary<string, object>>();

                    var document = Document.Create(container =>
                    {
                        container.Page(page =>
                        {
                            page.Margin(15);

                            page.Background().AlignCenter().AlignMiddle().Text("CONFIDENTIAL").FontSize(60).Bold().FontColor(Colors.Red.Lighten2);

                            page.Size(isLandscape ? PageSizes.Letter.Landscape() : PageSizes.Letter.Portrait());

                            page.Header().Background(GetReportColor(_reportHeaderBackground, "#BDBDBD")).PaddingVertical(5).PaddingHorizontal(10).Element(ComposeHeader);

                            page.Content().Background(GetReportColor(_reportContentBackground, "#EEEEEE")).Element(ComposeMainContent);

                            page.Footer().Background(GetReportColor(_reportFooterBackground, "#BDBDBD")).PaddingVertical(7).PaddingHorizontal(10).Element(ComposeFooter);

                        });
                    });


                    //await document.ShowInCompanionAsync(12500);

                    // Generate PDF first to populate documentData and pdfFiles during rendering
                    byte[] currentPdfBytes = document.GeneratePdf();

                    // After PDF is rendered, check if there are PDFs to merge
                    if (this.pdfFiles != null && this.pdfFiles.Count > 0)
                    {
                        PdfDocument outputPdf = new PdfDocument();

                        // Add pages from current document
                        using (var ms = new MemoryStream(currentPdfBytes))
                        {
                            var currentPdf = PdfReader.Open(ms, PdfDocumentOpenMode.Import);
                            for (int i = 0; i < currentPdf.PageCount; i++)
                            {
                                outputPdf.AddPage(currentPdf.Pages[i]);
                            }

                            ms.Close();
                        }


                        // Add pages from each external PDF
                        foreach (var data in this.pdfFiles)
                        {
                            var ext = Path.GetExtension(GetDictStringValue(data, "AzureFileName")).ToLowerInvariant();
                            if (ext == ".pdf")
                            {
                                try
                                {
                                    var imagePath = GetDictStringValue(data, "OriginalFileName");
                                    var fileName = System.IO.Path.GetFileName(imagePath);
                                    var pdfIconPath = this._clientIcons + "PDF_file_icon.png";

                                        // Add an informative page indicating the file merging is starting
                                        var fileNameDocument = Document.Create(container =>
                                        {
                                            container.Page(page =>
                                            {
                                                page.Margin(50);
                                                page.Content().AlignCenter().AlignMiddle().Column(col =>
                                                {
                                                    col.Item().Text("Merged PDF File")
                                                        .FontSize(32)
                                                        .Bold()
                                                        .FontColor(Colors.Blue.Darken2);

                                                    col.Item().PaddingTop(10).Text(fileName)
                                                        .FontSize(20)
                                                        .SemiBold()
                                                        .FontColor(Colors.Grey.Darken3);

                                                    if (File.Exists(pdfIconPath))
                                                        col.Item().PaddingTop(10).Height(60).Image(pdfIconPath);
                                                    else
                                                        col.Item().PaddingTop(10).Text("PDF attachment")
                                                            .FontSize(12)
                                                            .FontColor(Colors.Grey.Darken2);

                                                });
                                            });
                                        });

                                        byte[] fileNamePdfBytes = fileNameDocument.GeneratePdf();

                                        using (var msFileName = new MemoryStream(fileNamePdfBytes))
                                        {
                                            var fileNamePdf = PdfReader.Open(msFileName, PdfDocumentOpenMode.Import);
                                            for (int i = 0; i < fileNamePdf.PageCount; i++)
                                            {
                                                outputPdf.AddPage(fileNamePdf.Pages[i]);
                                            }
                                        }

                                        var fileRecordId = GetDictStringValue(data, "RecordId");
                                        var downloaded = await GetDocumentBytesByFileRecordId(this._formCode, fileRecordId);

                                        if (downloaded.FileBytes != null && downloaded.FileBytes.Length > 0)
                                        {
                                            using (var pdfStream = new MemoryStream(downloaded.FileBytes))
                                            {
                                                var inputPdf = PdfReader.Open(pdfStream, PdfDocumentOpenMode.Import);
                                                for (int i = 0; i < inputPdf.PageCount; i++)
                                                {
                                                    outputPdf.AddPage(inputPdf.Pages[i]);
                                                }
                                            }
                                        }
                                }
                                catch (Exception ex)
                                {
                                    Debug.WriteLine($"Skipped merging attachment PDF due to read/decrypt error: {ex.Message}");
                                }
                            }
                        }

                       // await document.ShowInCompanionAsync(12500);

                        byte[] pdfBytes;

                        using (var outStream = new MemoryStream())
                        {
                            outputPdf.Save(outStream, false);
                            pdfBytes = outStream.ToArray();   // Save PDF into memory
                        }

                        // Now delete the temp folder
                        if (File.Exists(tempFilePath))
                        {
                            string directoryPath = System.IO.Path.GetDirectoryName(tempFilePath);
                            if (Directory.Exists(directoryPath))
                            {
                                Directory.Delete(directoryPath, true);  // true = delete recursively
                                Console.WriteLine("Temporary files deleted successfully.");
                            }

                        }
                        return pdfBytes;  // Safe to return after cleanup

                    }
                    else
                    {
                        // No PDFs to merge, return the generated PDF as-is
                        return currentPdfBytes;
                    }
                }
                else
                {
                    return Encoding.UTF8.GetBytes("FormCode, TableName, and RecordId are required.");
                }
            }
            catch (Exception ex)
            {
                return Encoding.UTF8.GetBytes(ex.Message);
            }
        }

        private async Task LoadReportStylesAsync()
        {
            const string sql = @"
                SELECT report_page_orientation AS ""ReportPageOrientation"",
                       report_header_background AS ""ReportHeaderBackground"",
                       report_organization_name_color AS ""ReportOrganizationNameColor"",
                       report_header_text_color AS ""ReportHeaderTextColor"",
                       report_header_contact_color AS ""ReportHeaderContactColor"",
                       report_title_color AS ""ReportTitleColor"",
                       report_title_background AS ""ReportTitleBackground"",
                       report_content_background AS ""ReportContentBackground"",
                       report_table_header_background AS ""ReportTableHeaderBackground"",
                       report_table_header_text_color AS ""ReportTableHeaderTextColor"",
                       report_border_color AS ""ReportBorderColor"",
                       report_body_text_color AS ""ReportBodyTextColor"",
                       report_footer_background AS ""ReportFooterBackground"",
                       report_footer_text_color AS ""ReportFooterTextColor""
                FROM livegen.form_css
                WHERE form_code = @formCode
                LIMIT 1;";

            var rows = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", _formCode));
            var row = rows.FirstOrDefault();
            if (row == null)
                return;

            var orientation = GetDictStringValue(row, "ReportPageOrientation");
            _reportPageOrientation = string.Equals(orientation, "Landscape", StringComparison.OrdinalIgnoreCase)
                ? "Landscape"
                : "Portrait";
            _reportHeaderBackground = GetDictStringValue(row, "ReportHeaderBackground");
            _reportOrganizationNameColor = GetDictStringValue(row, "ReportOrganizationNameColor");
            _reportHeaderTextColor = GetDictStringValue(row, "ReportHeaderTextColor");
            _reportHeaderContactColor = GetDictStringValue(row, "ReportHeaderContactColor");
            _reportTitleColor = GetDictStringValue(row, "ReportTitleColor");
            _reportTitleBackground = GetDictStringValue(row, "ReportTitleBackground");
            _reportContentBackground = GetDictStringValue(row, "ReportContentBackground");
            _reportTableHeaderBackground = GetDictStringValue(row, "ReportTableHeaderBackground");
            _reportTableHeaderTextColor = GetDictStringValue(row, "ReportTableHeaderTextColor");
            _reportBorderColor = GetDictStringValue(row, "ReportBorderColor");
            _reportBodyTextColor = GetDictStringValue(row, "ReportBodyTextColor");
            _reportFooterBackground = GetDictStringValue(row, "ReportFooterBackground");
            _reportFooterTextColor = GetDictStringValue(row, "ReportFooterTextColor");
        }

        private static Color GetReportColor(string value, string fallback)
        {
            bool isValidHex = value?.Length == 7
                && value[0] == '#'
                && value.AsSpan(1).ToString().All(Uri.IsHexDigit);

            return Color.FromHex(isValidHex ? value : fallback);
        }

        void ComposeHeader(IContainer container)
        {
            userDetails = _pgSqlQueryExecutor
                .GetSingleRowValueAsync("UserRegistration", "Email", this._userEmail ?? string.Empty)
                .GetAwaiter()
                .GetResult();
            var user = userDetails?.FirstOrDefault();
            var clientCode = user is null ? string.Empty : GetDictStringValue(user, "ClientCode");
            clientDetails = string.IsNullOrWhiteSpace(clientCode)
                ? new List<Dictionary<string, object>>()
                : _clientHelperUitilityService.GetClientDetails(clientCode).GetAwaiter().GetResult();
            if (clientDetails is null || clientDetails.Count == 0)
            {
                clientDetails = new List<Dictionary<string, object>>
                {
                    new()
                    {
                        ["OrganizationName"] = string.Empty,
                        ["OfficeAddress"] = string.Empty,
                        ["OfficeContact"] = string.Empty,
                        ["SupportMail"] = string.Empty,
                        ["Logo"] = string.Empty
                    }
                };
            }

            container.Row(row =>
            {
                row.RelativeItem().Column(column =>
                {
                    // Title
                    column.Item().PaddingTop(2).AlignLeft().Text(text =>
                    {
                        text.Span(GetDictStringValue(clientDetails[0], "OrganizationName"))
                            .FontSize(21)
                            .Bold()
                            .FontColor(GetReportColor(_reportOrganizationNameColor, "#E53935"));
                    });

                    // Address
                    column.Item().PaddingTop(4).AlignLeft().Text(text =>
                    {
                        //text.Span("Address: ").SemiBold().FontColor(Colors.Grey.Darken3);
                        text.Span(GetDictStringValue(clientDetails[0], "OfficeAddress"))
                            .FontColor(GetReportColor(_reportHeaderTextColor, "#1976D2"));
                    }); 

                    // Comapny Details
                    column.Item().PaddingTop(5).Row(row2 =>
                    {
                        row2.RelativeItem().AlignLeft()
                            .Text($"Contact No: {GetDictStringValue(clientDetails[0], "OfficeContact")}")
                            .SemiBold()
                            .FontColor(GetReportColor(_reportHeaderContactColor, "#212121"));

                        row2.RelativeItem().AlignLeft()
                            .Text(GetDictStringValue(clientDetails[0], "SupportMail"))
                            .SemiBold()
                            .FontColor(GetReportColor(_reportHeaderContactColor, "#212121"));
                    });

                    //// Project Name
                    //column.Item().PaddingTop(4).Text(text =>
                    //{
                    //    text.Span("Project Name: ").SemiBold().FontColor(Colors.Grey.Darken3);
                    //    text.Span("Document Expiration Report").FontColor(Colors.Blue.Darken2);
                    //});

                    //// Dates
                    //column.Item().PaddingTop(5).Row(row2 =>
                    //{
                    //    row2.RelativeItem().AlignLeft()
                    //        .Text($"Submit date: {DateTime.Now:dd-MM-yyyy hh:mm:ss tt}")
                    //        .SemiBold()
                    //        .FontColor(Colors.Grey.Darken3);

                    //    row2.RelativeItem().AlignLeft()
                    //        .Text($"Due date: {DateTime.Now.AddYears(1):dd-MM-yyyy hh:mm:ss tt}")
                    //        .SemiBold()
                    //        .FontColor(Colors.Red.Darken4);
                    //});
                });

                var logoName = GetDictStringValue(clientDetails[0], "Logo");
                var logoPath = string.IsNullOrWhiteSpace(logoName)
                    ? string.Empty
                    : Path.Combine(this._clientIcons ?? string.Empty, logoName);
                if (!string.IsNullOrWhiteSpace(logoPath) && File.Exists(logoPath))
                {
                    row.ConstantItem(70)
                       .PaddingTop(5)
                       .PaddingBottom(5)
                       .Height(60)
                       .AlignCenter()
                       .AlignMiddle()
                       .Image(logoPath)
                       .FitArea();
                }
            });

        }

        void ComposeFooter(IContainer container)
        {
            var formReportNote = _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormCss", "FormReportNote", "FormCode", this._formCode).GetAwaiter().GetResult();

            container.Column(column =>
            {
                // Second row  left info and right page number
                column.Item().Row(row =>
                {
                    row.RelativeItem(80).AlignLeft().Text(formReportNote).FontSize(12)
                        .FontColor(GetReportColor(_reportFooterTextColor, "#B71C1C")).SemiBold();

                    row.RelativeItem(20).AlignRight().PaddingRight(5).Text(text =>
                    {
                        var footerColor = GetReportColor(_reportFooterTextColor, "#B71C1C");
                        text.Span("Page ").FontColor(footerColor);
                        text.CurrentPageNumber().FontColor(footerColor);
                        text.Span(" of ").FontColor(footerColor);
                        text.TotalPages().FontColor(footerColor);
                    });
                });

            });
        }


        void ComposeMainContent(IContainer container)
        {
            container.PaddingVertical(0).Column(column =>
            {
                column.Item().Height(5);

                column.Item().PaddingBottom(3).Element(ReportTableHeaderContainer);

                column.Item().PaddingBottom(3).Element(ReportTableData);

                column.Item().Element(e => e.PageBreak());

                column.Item().PaddingBottom(3).Element(ReportDescriptionContainer);

                //column.Item().PaddingBottom(3).Element(ImageGridContainer);


                if (this.documentData.Count > 0)
                {
                    column.Item().Element(e => e.PageBreak());

                    /// Image Containor
                    column.Item().PaddingTop(0).Element(ImageControlDetailsContainer);
                }

                if (this.signatureData.Count > 0 || this.matrixData.Count > 0)
                {
                    column.Item().Element(SignatureAndMatrixDetailsContainer);
                }

            });

        }

        void SignatureAndMatrixDetailsContainer(IContainer container)
        {
            container.Column(column =>
            {
                //  Matrix Tables 
                foreach (var entry in this.matrixData)
                {
                    var sectionName = entry["SectionName"]?.ToString() ?? "";
                    var label       = entry["Label"]?.ToString() ?? "";
                    var jsonVal     = entry["Value"]?.ToString() ?? "";

                    column.Item().PageBreak();
                    column.Item().Section(sectionName).Column(col =>
                    {

                        col.Item().PaddingTop(3).PaddingBottom(5).AlignCenter()
                           .Text($"Matrix Table  {label}")
                           .FontSize(19).Bold().Underline();

                        col.Item().PaddingVertical(10).PaddingHorizontal(10).Column(tblCol =>
                        {
                            try
                            {
                                using var jsonDoc = JsonDocument.Parse(jsonVal);
                                var root = jsonDoc.RootElement;
                                var matHeaders = root.GetProperty("colHeaders")
                                    .EnumerateArray().Select(e => e.GetString() ?? "").ToList();
                                var matRows = root.GetProperty("data")
                                    .EnumerateArray()
                                    .Select(r => r.EnumerateArray().Select(c => c.GetString() ?? "").ToList())
                                    .ToList();

                                int totalCols = matHeaders.Count;
                                // 5 cols  portrait 11pt
                                // 6-10 cols  landscape (RotateRight) 9pt
                                // >10 cols  split into batches of 8 cols on portrait pages
                                const int portraitLimit  = 5;
                                const int landscapeLimit = 10;
                                const int batchSize      = 8;

                                if (totalCols <= landscapeLimit)
                                {
                                    bool isWide    = totalCols > portraitLimit;
                                    float cellPad  = isWide ? 4f : 6f;
                                    float fontSize = isWide ? 9f : 11f;

                                    Action<TableDescriptor> buildTable = innerTable =>
                                    {
                                        innerTable.ColumnsDefinition(cols =>
                                        {
                                            for (int c = 0; c < totalCols; c++) cols.RelativeColumn();
                                        });
                                        innerTable.Header(hdr =>
                                        {
                                            foreach (var h in matHeaders)
                                                hdr.Cell().Background(GetReportColor(_reportTableHeaderBackground, "#EEEEEE"))
                                                    .Padding(cellPad).Text(h).FontSize(fontSize).Bold()
                                                    .FontColor(GetReportColor(_reportTableHeaderTextColor, "#000000"));
                                        });
                                        foreach (var matRow in matRows)
                                            foreach (var cell in matRow)
                                                innerTable.Cell()
                                                    .Border(1).BorderColor(GetReportColor(_reportBorderColor, "#E0E0E0"))
                                                    .Padding(cellPad).Text(cell).FontSize(fontSize)
                                                    .FontColor(GetReportColor(_reportBodyTextColor, "#000000"));
                                    };

                                    if (isWide)
                                        tblCol.Item().RotateRight().Table(buildTable);
                                    else
                                        tblCol.Item().Table(buildTable);
                                }
                                else
                                {
                                    // Split wide matrix into column batches  each batch on its own portrait page
                                    int batchCount = (int)Math.Ceiling(totalCols / (double)batchSize);
                                    for (int b = 0; b < batchCount; b++)
                                    {
                                        int startCol    = b * batchSize;
                                        int endCol      = Math.Min(startCol + batchSize, totalCols);
                                        var batchHdrs   = matHeaders.Skip(startCol).Take(endCol - startCol).ToList();

                                        tblCol.Item()
                                            .PaddingBottom(4)
                                            .Text($"Part {b + 1} of {batchCount}  (Columns {startCol + 1}{endCol} of {totalCols})")
                                            .FontSize(9).FontColor(Colors.Grey.Darken2).Italic();

                                        tblCol.Item().PaddingBottom(10).Table(innerTable =>
                                        {
                                            innerTable.ColumnsDefinition(cols =>
                                            {
                                                for (int c = 0; c < batchHdrs.Count; c++) cols.RelativeColumn();
                                            });
                                            innerTable.Header(hdr =>
                                            {
                                                foreach (var h in batchHdrs)
                                                    hdr.Cell().Background(GetReportColor(_reportTableHeaderBackground, "#EEEEEE"))
                                                        .Padding(4).Text(h).FontSize(9).Bold()
                                                        .FontColor(GetReportColor(_reportTableHeaderTextColor, "#000000"));
                                            });
                                            foreach (var matRow in matRows)
                                            {
                                                var slice = matRow.Skip(startCol).Take(endCol - startCol).ToList();
                                                foreach (var cell in slice)
                                                    innerTable.Cell()
                                                        .Border(1).BorderColor(GetReportColor(_reportBorderColor, "#E0E0E0"))
                                                        .Padding(4).Text(cell).FontSize(9)
                                                        .FontColor(GetReportColor(_reportBodyTextColor, "#000000"));
                                            }
                                        });

                                        if (b < batchCount - 1)
                                            tblCol.Item().PageBreak();
                                    }
                                }
                            }
                            catch
                            {
                                tblCol.Item()
                                    .Text("[Unable to render matrix table]")
                                    .FontColor(Colors.Red.Medium);
                            }
                        });
                    });
                }

                //  Signatures 
                foreach (var entry in this.signatureData)
                {
                    var sectionName = entry["SectionName"]?.ToString() ?? "";
                    var label = entry["Label"]?.ToString() ?? "";
                    var base64Val = entry["Value"]?.ToString() ?? "";

                    column.Item().PageBreak();
                    column.Item().Section(sectionName).Column(col =>
                    {

                        col.Item().PaddingTop(3).PaddingBottom(5).AlignCenter()
                           .Text($"Signature  {label}")
                           .FontSize(19).Bold().Underline();

                        col.Item().PaddingVertical(15).AlignCenter().BorderColor(Colors.Grey.Lighten1).Border(1).Column(imgCol =>
                        {
                            try
                            {
                                var commaIdx = base64Val.IndexOf(',');
                                var b64 = commaIdx >= 0 ? base64Val[(commaIdx + 1)..] : base64Val;
                                byte[] imgBytes = Convert.FromBase64String(b64);
                                imgCol.Item().MaxWidth(500).AlignCenter().Image(imgBytes).FitArea();
                            }
                            catch
                            {
                                imgCol.Item()
                                    .Text("[Unable to render signature image]")
                                    .FontColor(Colors.Red.Medium);
                            }
                        });
                    });
                }
            });
        }

        void ReportTableHeaderContainer(IContainer container)
        {
            container.Background(GetReportColor(_reportTitleBackground, "#BDBDBD")).Padding(5).Column(column =>
            {
              //  column.Item().Height(3);
                column.Item().AlignCenter().Text($"Project {this._tableName} Details").FontSize(16).Bold()
                    .FontColor(GetReportColor(_reportTitleColor, "#2196F3"));

                //column.Item().AlignCenter().Text($"Project {this._tableName} Details").FontSize(16).Bold().FontColor(Colors.Blue.Medium);
                //column.Item().Text("");
            });
        }

        void ReportTableData(IContainer container)
        {
            container.Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.ConstantColumn(100);
                    columns.ConstantColumn(150);
                    columns.RelativeColumn();
                });

                table.Header(header =>
                {
                    header.Cell().Element(CellStyleHeader).Width(45).PaddingLeft(5).PaddingBottom(5)
                        .Text("Sr No.").FontColor(GetReportColor(_reportTableHeaderTextColor, "#000000"));
                    header.Cell().Element(CellStyleHeader).PaddingBottom(5)
                        .Text("Headers").FontColor(GetReportColor(_reportTableHeaderTextColor, "#000000"));
                    header.Cell().Element(CellStyleHeader).PaddingBottom(5)
                        .Text("Data").FontColor(GetReportColor(_reportTableHeaderTextColor, "#000000"));
                });

                var tbldata = GetReportData(this._formCode, this._recordId, this._userEmail, "PDF").GetAwaiter().GetResult();
                recordDetails = tbldata;
                this.documentData = new List<Dictionary<string, object>>();
                this.signatureData = new List<Dictionary<string, object>>();
                this.matrixData = new List<Dictionary<string, object>>();
                int localCounter = 1;

                if (tbldata != null)
                {
                    for (int i = 0; i < tbldata.Count; i++)
                    {
                        foreach (var column in tbldata[i])
                        {

                            table.Cell().Element(CellStyleRow).PaddingLeft(10).Text(localCounter.ToString());

                            string orignalFieldName = _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                                               "FormGridTableInfo",
                                               "GridLabel",
                                               "FormFieldUniqueName",
                                               column.Key
                                           ).GetAwaiter().GetResult();

                            string identifyThefileControl = _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                                               "FormGridTableInfo",
                                               "ControlType",
                                               "FormFieldUniqueName",
                                               column.Key
                                           ).GetAwaiter().GetResult();

                            object fieldValue = "";

                            if (column.Key.ToString() == "RecordId")
                            {
                                table.Cell().Element(CellStyleRow).Text($"Record Number");
                            }
                            else
                            {
                                table.Cell().Element(CellStyleRow).Text($"{orignalFieldName}");
                            }


                            if (column.Key.ToString() == "record_id")
                            {
                                fieldValue = "Record Number";
                            }
                            else
                            {
                                fieldValue = column.Value ?? "";
                            }

                            // Resolve buttongroup / cardselect raw stored value  display text
                            var ctNorm = (identifyThefileControl ?? "").Replace(" ", "").ToLowerInvariant();
                            if ((ctNorm == "buttongroup" || ctNorm == "cardselect")
                                && !string.IsNullOrWhiteSpace(fieldValue?.ToString()))
                            {
                                fieldValue = _optionResolver
                                    .ResolveSelectDisplayTextAsync(this._formCode, column.Key, fieldValue.ToString()!)
                                    .GetAwaiter().GetResult();
                            }

                            // ---------- SIGNATURE  link to separate page ----------
                            if (ctNorm == "signature" && !string.IsNullOrWhiteSpace(fieldValue?.ToString()))
                            {
                                string sigSection = $"sig_{column.Key}";
                                this.signatureData.Add(new Dictionary<string, object>
                                {
                                    { "SectionName", sigSection },
                                    { "Label",       orignalFieldName ?? column.Key },
                                    { "Value",       fieldValue.ToString()! }
                                });
                                table.Cell().Element(CellStyleRow).SectionLink(sigSection).Text(text =>
                                {
                                    text.Span("Show the Signature (Page ")
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                    text.BeginPageNumberOfSection(sigSection)
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                    text.Span(")")
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                });
                            }
                            // ---------- MATRIX  link to separate page ----------
                            else if (ctNorm == "matrix" && !string.IsNullOrWhiteSpace(fieldValue?.ToString()))
                            {
                                string matSection = $"mat_{column.Key}";
                                this.matrixData.Add(new Dictionary<string, object>
                                {
                                    { "SectionName", matSection },
                                    { "Label",       orignalFieldName ?? column.Key },
                                    { "Value",       fieldValue.ToString()! }
                                });
                                table.Cell().Element(CellStyleRow).SectionLink(matSection).Text(text =>
                                {
                                    text.Span("Show the Matrix Table (Page ")
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                    text.BeginPageNumberOfSection(matSection)
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                    text.Span(")")
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                });
                            }
                            // ---------- FILE CONTROLS  link to image detail section ----------
                            else if ((ctNorm == "photowithcomment" || ctNorm == "documentwithexpiration" ||
                                      ctNorm == "documentwithexpirationandremarknote" || ctNorm == "file" ||
                                      ctNorm == "webcamphoto" || ctNorm == "imageannotation")
                                     && !string.IsNullOrWhiteSpace(fieldValue?.ToString()))
                            {
                                string fileSection = $"file_{column.Key}";
                                string fileLinkLabel = ctNorm switch
                                {
                                    "photowithcomment"                    => "Show Photos with Comments",
                                    "documentwithexpiration"              => "Show Documents with Expiration",
                                    "documentwithexpirationandremarknote" => "Show Documents with Expiration & Remark",
                                    _                                     => "Show Photos / Files"
                                };
                                table.Cell().Element(CellStyleRow).SectionLink(fileSection).Text(text =>
                                {
                                    text.Span(fileLinkLabel + " (Page ")
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                    text.BeginPageNumberOfSection(fileSection)
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                    text.Span(")")
                                        .FontColor(Colors.Blue.Medium)
                                        .Underline();
                                });
                            }
                            // ---------- TIME  force AM/PM uppercase ----------
                            else if (ctNorm == "time")
                            {
                                var timeDisplay = (fieldValue?.ToString() ?? "")
                                    .Replace(" am", " AM", StringComparison.OrdinalIgnoreCase)
                                    .Replace(" pm", " PM", StringComparison.OrdinalIgnoreCase);
                                table.Cell().Element(CellStyleRow).Text(timeDisplay);
                            }
                            // ---------- DEFAULT ----------
                            else
                            {
                                table.Cell().Element(CellStyleRow).Text(
                                    CultureInfo.CurrentCulture.TextInfo.ToTitleCase(fieldValue.ToString()?.ToLower() ?? "")
                                );
                            }

                            localCounter++;

                            if (!string.IsNullOrEmpty(ctNorm) &&
                                (ctNorm == "file" || ctNorm == "photowithcomment" ||
                                 ctNorm == "documentwithexpiration" || ctNorm == "documentwithexpirationandremarknote" ||
                                 ctNorm == "webcamphoto" || ctNorm == "imageannotation"))
                            {
                                this._imageColumnName = column.Key.ToString();
                                this.documentData.Add(new Dictionary<string, object>
                                {
                                    { "RecordId", this._recordId },
                                    { "ImageColumnName", this._imageColumnName },
                                    { "ControlType", ctNorm },
                                    { "SectionName", $"file_{column.Key}" }
                                });
                            }

                        }
                    }
                }

                IContainer CellStyleHeader(IContainer container)
                {
                    return container.Background(GetReportColor(_reportTableHeaderBackground, "#EEEEEE"))
                        .DefaultTextStyle(x => x.SemiBold())
                        .PaddingVertical(2).BorderBottom(1)
                        .BorderColor(GetReportColor(_reportBorderColor, "#E0E0E0"));
                }

                IContainer CellStyleRow(IContainer container)
                {
                    return container.DefaultTextStyle(x => x.FontColor(GetReportColor(_reportBodyTextColor, "#000000")))
                        .BorderBottom(1).BorderColor(GetReportColor(_reportBorderColor, "#E0E0E0")).PaddingVertical(5);
                }
            });
        }

        void ReportDescriptionContainer(IContainer container)
        {
            string reportDescription = _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                                             "FormCss",
                                             "FormReportDescription",
                                             "FormCode",
                                             this._formCode
                                         ).GetAwaiter().GetResult();


            container.ExtendHorizontal()
                     .Background(GetReportColor(_reportContentBackground, "#EEEEEE"))
                     .AlignLeft()
                     .Column(column =>
                     {
                         column.Item().Height(5);

                         column.Item()
                             .ExtendHorizontal()   //  Important
                             .Background(GetReportColor(_reportTitleBackground, "#BDBDBD"))
                             .Padding(5)
                             .AlignLeft()
                             .Text($"{this._tableName} Description")
                             .FontSize(14)
                             .Bold()
                             .FontColor(GetReportColor(_reportTitleColor, "#2196F3"));

                         column.Item()
                             .ExtendHorizontal()   //  Important
                             .PaddingLeft(5).PaddingTop(3)
                             .Text(reportDescription)
                             .FontSize(13)
                             .FontColor(GetReportColor(_reportBodyTextColor, "#000000"));
                     });


        }

        void ImageGridContainer(IContainer container)
        {
            container.Background(Colors.Grey.Lighten3).Column(column =>
            {
                var imageFiles = Directory.GetFiles(this._clientIcons); // or your dynamic list

                column.Item().Height(5);
                column.Item()
                    .Background(Colors.Grey.Lighten1)
                    .ExtendHorizontal()
                    .Padding(5)
                    .Text("Company Product Images")
                    .FontSize(14)
                    .Bold();

                int columns = 4; // how many images per row

                column.Item().Padding(5).Table(table =>
                {
                    // Define columns
                    table.ColumnsDefinition(col =>
                    {
                        for (int i = 0; i < columns; i++)
                            col.RelativeColumn();
                    });

                    int index = 0;

                    foreach (var imagePath in imageFiles)
                    {
                        table.Cell().Element(container =>
                        {
                            container
                                .Padding(5)
                                .AspectRatio(1)
                                .Border(1).AlignCenter().AlignMiddle()
                                .Image(File.ReadAllBytes(imagePath))
                                .FitArea();
                        });

                        index++;
                    }

                    //  Fill empty cells if last row is incomplete
                    int remainder = imageFiles.Length % columns;
                    if (remainder != 0)
                    {
                        int emptyCells = columns - remainder;
                        for (int i = 0; i < emptyCells; i++)
                        {
                            table.Cell().Element(e => e); // empty cell
                        }
                    }
                });

            });
        }

        void ImageControlDetailsContainer(IContainer container)
        {
            var reportContentColor = GetReportColor(_reportContentBackground, "#EEEEEE");
            var reportTitleBackgroundColor = GetReportColor(_reportTitleBackground, "#BDBDBD");
            var reportTitleTextColor = GetReportColor(_reportTitleColor, "#2196F3");
            var reportTableHeaderBackgroundColor = GetReportColor(_reportTableHeaderBackground, "#EEEEEE");
            var reportTableHeaderTextColor = GetReportColor(_reportTableHeaderTextColor, "#000000");
            var reportBodyTextColor = GetReportColor(_reportBodyTextColor, "#000000");

            container.Background(reportContentColor).PaddingTop(0).Column(column =>
            {
                this.tempReportFolderName = Guid.NewGuid().ToString().ToUpper();
                var pdfIconPath = this._clientIcons + "PDF_file_icon.png";
                var imageUnavailablePath = this._clientIcons + "image_not_available.jpg";
                for (var j = 0; j < this.documentData.Count; j++)
                {
                    string fileSection = documentData[j].ContainsKey("SectionName")
                        ? documentData[j]["SectionName"]?.ToString() ?? ""
                        : "";

                    string orignalFieldName = documentData[j]["ImageColumnName"]?.ToString() ?? "File";
                    try
                    {
                        var labelValue = _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                                                    "FormGridTableInfo",
                                                    "GridLabel",
                                                    "FormFieldUniqueName",
                                                    (string)documentData[j]["ImageColumnName"]
                                                ).GetAwaiter().GetResult();
                        if (!string.IsNullOrWhiteSpace(labelValue))
                            orignalFieldName = labelValue;
                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Using fallback file section title due to label lookup error: {ex.Message}");
                    }

                    List<Dictionary<string, object>> imageData;
                    try
                    {
                        imageData = _fileUploadService.GetListOfRecordIdAndColumnName(this._formCode, (string)documentData[j]["RecordId"], (string)documentData[j]["ImageColumnName"]).Result;
                    }
                    catch (Exception ex)
                    {
                        Debug.WriteLine($"Skipping file-control section due to file list error: {ex.Message}");
                        continue;
                    }

                    if (imageData == null || imageData.Count == 0)
                    {
                        var emptyHeaderContainer = !string.IsNullOrEmpty(fileSection)
                            ? column.Item().Section(fileSection)
                            : column.Item();

                        emptyHeaderContainer.Background(reportTitleBackgroundColor).ExtendHorizontal().Padding(5).AlignCenter()
                            .Text("Photo list Of " + orignalFieldName)
                            .FontSize(19).Bold().Underline()
                            .FontColor(reportTitleTextColor);

                        column.Item().PaddingBottom(6).AlignCenter()
                            .Text("No files found for this control.")
                            .FontSize(12)
                            .FontColor(reportBodyTextColor);

                        if (j < documentData.Count - 1)
                            column.Item().Element(e => e.PageBreak());

                        continue;
                    }

                    bool isFirstGroup = true;

                    for (var i = 0; i < imageData.Count; i += 3)
                    {
                        column.Spacing(2);
                        // Image section header  first group gets the section anchor for navigation
                        var headerContainer = (isFirstGroup && !string.IsNullOrEmpty(fileSection))
                            ? column.Item().Section(fileSection)
                            : column.Item();
                        headerContainer.Background(reportTitleBackgroundColor).ExtendHorizontal().Padding(5).AlignCenter()
                            .Text("Photo list Of " + orignalFieldName)
                            .FontSize(19).Bold().Underline()
                            .FontColor(reportTitleTextColor);
                        isFirstGroup = false;

                        // Row of up to 3 images
                        column.Item().Row(row =>
                        {
                            for (int k = 0; k < 3; k++)
                            {
                                int index = i + k;

                                if (index < imageData.Count)
                                {
                                    row.RelativeItem().Padding(5).Column(col =>
                                    {

                                        var fileName = imageData[index]["AzureFileName"]?.ToString() ?? string.Empty;
                                        var ext = System.IO.Path.GetExtension(fileName.ToString()).ToLowerInvariant();

                                        // Build download URL for this file
                                        var req = _httpContextAccessor.HttpContext?.Request;
                                        string baseUrl = req != null ? $"{req.Scheme}://{req.Host}" : string.Empty;
                                        string fileRecordId = imageData[index]["RecordId"]?.ToString() ?? string.Empty;
                                        string fileDownloadUrl = !string.IsNullOrEmpty(baseUrl) && !string.IsNullOrEmpty(fileRecordId)
                                            ? $"{baseUrl}/api/FileUpload/ViewFile/{this._formCode}/{fileRecordId}"
                                            : string.Empty;

                                        if (ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".gif" || ext == ".bmp" || ext == ".webp" || ext == ".tiff")
                                        {

                                            col.Item().PaddingBottom(5)
                                            .Text("Photo " + (index + 1))
                                            .AlignCenter()
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTitleTextColor);

                                            try
                                            {
                                                var fileRecordId2 = GetDictStringValue(imageData[index], "RecordId");
                                                var downloaded = GetDocumentBytesByFileRecordId(this._formCode, fileRecordId2).GetAwaiter().GetResult();

                                                if (downloaded.FileBytes != null && downloaded.FileBytes.Length > 0)
                                                {
                                                    if (!string.IsNullOrEmpty(fileDownloadUrl))
                                                        col.Item().PaddingBottom(3).Hyperlink(fileDownloadUrl).Image(downloaded.FileBytes);
                                                    else
                                                        col.Item().PaddingBottom(3).Image(downloaded.FileBytes);

                                                    if (!string.IsNullOrEmpty(fileDownloadUrl))
                                                        col.Item().PaddingBottom(5).AlignCenter().Hyperlink(fileDownloadUrl)
                                                            .Text("View Photo")
                                                                .FontSize(11).FontColor(reportTitleTextColor).Underline();
                                                }
                                                else
                                                {
                                                    if (File.Exists(imageUnavailablePath))
                                                        col.Item().PaddingBottom(3).AlignCenter().Image(imageUnavailablePath);
                                                    else
                                                        col.Item().PaddingBottom(3).AlignCenter().Text("Image unavailable").FontSize(11).FontColor(Colors.Red.Darken2);
                                                    col.Item().PaddingBottom(5).AlignCenter().Text("Photo unavailable").FontSize(11).FontColor(Colors.Red.Darken2);
                                                }
                                            }
                                            catch (Exception ex)
                                            {
                                                Debug.WriteLine($"Skipped rendering uploaded image due to read/decrypt error: {ex.Message}");
                                                if (File.Exists(imageUnavailablePath))
                                                    col.Item().PaddingBottom(3).AlignCenter().Image(imageUnavailablePath);
                                                else
                                                    col.Item().PaddingBottom(3).AlignCenter().Text("Image unavailable").FontSize(11).FontColor(Colors.Red.Darken2);
                                                col.Item().PaddingBottom(5).AlignCenter().Text("Photo unavailable").FontSize(11).FontColor(Colors.Red.Darken2);
                                            }
                                        }
                                        else
                                        {

                                            col.Item().PaddingBottom(5)
                                            .Text("PDF " + (index + 1))
                                            .AlignCenter()
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTitleTextColor);

                                            if (File.Exists(pdfIconPath))
                                            {
                                                if (!string.IsNullOrEmpty(fileDownloadUrl))
                                                    col.Item().PaddingBottom(3).Hyperlink(fileDownloadUrl).Image(pdfIconPath);
                                                else
                                                    col.Item().PaddingBottom(3).Image(pdfIconPath);
                                            }
                                            else
                                            {
                                                col.Item().PaddingBottom(3).AlignCenter().Text("PDF attachment")
                                                    .FontSize(11)
                                                    .FontColor(reportBodyTextColor);
                                            }

                                            if (!string.IsNullOrEmpty(fileDownloadUrl))
                                                col.Item().PaddingBottom(5).AlignCenter().Hyperlink(fileDownloadUrl)
                                                    .Text("View PDF")
                                                    .FontSize(11).FontColor(reportTitleTextColor).Underline();

                                            // Accumulate PDFs instead of replacing - add to list
                                            if (this.pdfFiles == null)
                                                this.pdfFiles = new List<Dictionary<string, object>>();
                                            this.pdfFiles.Add(imageData[index]);
                                        }

                                        col.Item().PaddingBottom(5)
                                            .AlignCenter()
                                            .Text(DateTime.Now.ToString("dd-MM-yyyy hh:mm tt"))
                                            .FontSize(12)
                                            .FontColor(reportBodyTextColor);
                                    });
                                }
                                else
                                {
                                    row.RelativeItem().Padding(5); // placeholder for empty slot
                                }
                            }
                        });

                        // Now show comments under each image (one by one, vertically)
                        for (int k = 0; k < 3; k++)
                        {
                            int index = i + k;

                            if (index < imageData.Count)
                            {
                                column.Item().PaddingBottom(3).Column(col =>
                                {
                                    var fileName = imageData[index]["AzureFileName"]?.ToString() ?? string.Empty;
                                    var ext = System.IO.Path.GetExtension(fileName).ToLowerInvariant();
                                    if (ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".gif" || ext == ".bmp" || ext == ".webp" || ext == ".tiff")
                                    {

                                        if ((string)documentData[j]["ControlType"].ToString() == "photowithcomment")
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                            .Text("Photo " + (index + 1) + " Comment")
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTableHeaderTextColor);

                                            string textValue = imageData[index]["FileComment"] == null ? "" : imageData[index]["FileComment"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)
                                             .FontSize(14)
                                             .FontColor(reportBodyTextColor);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentwithexpiration")
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                            .Text("Document " + (index + 1) + " Expiration Period")
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTableHeaderTextColor);

                                            string fromDate = imageData[index]["FromDate"] == null ? "" : imageData[index]["FromDate"].ToString();
                                            string toDate = imageData[index]["ToDate"] == null ? "" : imageData[index]["ToDate"].ToString();

                                            if (DateTime.TryParse(fromDate.ToString(), out DateTime fromParsedDate))
                                            {
                                                fromDate = fromParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            if (DateTime.TryParse(toDate.ToString(), out DateTime toParsedDate))
                                            {
                                                toDate = toParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            col.Item().Padding(5)
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(reportBodyTextColor);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentwithexpirationandremarknote")
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                            .Text("Document " + (index + 1) + " Expiration Period With Remark Note")
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTableHeaderTextColor);

                                            string fromDate = imageData[index]["FromDate"] == null ? "" : imageData[index]["FromDate"].ToString();
                                            string toDate = imageData[index]["ToDate"] == null ? "" : imageData[index]["ToDate"].ToString();

                                            if (DateTime.TryParse(fromDate.ToString(), out DateTime fromParsedDate))
                                            {
                                                fromDate = fromParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            if (DateTime.TryParse(toDate.ToString(), out DateTime toParsedDate))
                                            {
                                                toDate = toParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            col.Item().Padding(5)
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(reportBodyTextColor);

                                            string textValue = imageData[index]["RemarkNote"] == null ? "" : imageData[index]["RemarkNote"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)
                                             .FontSize(14)
                                             .FontColor(reportBodyTextColor);
                                        }
                                        else
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                            .Text("Photo " + (index + 1) + " File Name")
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTableHeaderTextColor);

                                            string textValue = imageData[index]["OriginalFileName"] == null ? "" : imageData[index]["OriginalFileName"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(reportBodyTextColor);
                                        }

                                    }
                                    else
                                    {

                                        if ((string)documentData[j]["ControlType"].ToString() == "photowithcomment")
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                           .Text("PDF file " + (index + 1) + " Comment")
                                           .FontSize(14)
                                           .Bold()
                                           .FontColor(reportTableHeaderTextColor);

                                            string textValue = imageData[index]["FileComment"] == null ? "" : imageData[index]["FileComment"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)
                                             .FontSize(14)
                                             .FontColor(reportBodyTextColor);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentwithexpiration")
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                           .Text("Document " + (index + 1) + " Expiration Period")
                                           .FontSize(14)
                                           .Bold()
                                           .FontColor(reportTableHeaderTextColor);

                                            string fromDate = imageData[index]["FromDate"] == null ? "" : imageData[index]["FromDate"].ToString();
                                            string toDate = imageData[index]["ToDate"] == null ? "" : imageData[index]["ToDate"].ToString();

                                            if (DateTime.TryParse(fromDate.ToString(), out DateTime fromParsedDate))
                                            {
                                                fromDate = fromParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            if (DateTime.TryParse(toDate.ToString(), out DateTime toParsedDate))
                                            {
                                                toDate = toParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            col.Item().Padding(5)
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(reportBodyTextColor);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentwithexpirationandremarknote")
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                            .Text("Document " + (index + 1) + " Expiration Period With Remark Note")
                                            .FontSize(14)
                                            .Bold()
                                            .FontColor(reportTableHeaderTextColor);

                                            string fromDate = imageData[index]["FromDate"] == null ? "" : imageData[index]["FromDate"].ToString();
                                            string toDate = imageData[index]["ToDate"] == null ? "" : imageData[index]["ToDate"].ToString();

                                            if (DateTime.TryParse(fromDate.ToString(), out DateTime fromParsedDate))
                                            {
                                                fromDate = fromParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            if (DateTime.TryParse(toDate.ToString(), out DateTime toParsedDate))
                                            {
                                                toDate = toParsedDate.ToString("dd-MM-yyyy");
                                            }

                                            col.Item().Padding(5)
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(reportBodyTextColor);

                                            string textValue = imageData[index]["RemarkNote"] == null ? "" : imageData[index]["RemarkNote"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)
                                             .FontSize(14)
                                             .FontColor(reportBodyTextColor);
                                        }
                                        else
                                        {
                                            col.Item().Background(reportTableHeaderBackgroundColor).Padding(5)
                                           .Text("PDF " + (index + 1) + " File Name")
                                           .FontSize(14)
                                           .Bold()
                                           .FontColor(reportTableHeaderTextColor);

                                            string textValue = imageData[index]["OriginalFileName"] == null ? "" : imageData[index]["OriginalFileName"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(reportBodyTextColor);
                                        }

                                        //col.Item().Padding(5)
                                        //    //.Text(Path.GetFileName(imageData[index]["ImagePath"].ToString())) // Replace with comment field if available 
                                        //    .Text(System.IO.Path.GetFileName(imageData[index]["OrignalFileName"].ToString()))
                                        //    .FontSize(14)
                                        //    .FontColor(Colors.Grey.Darken1);

                                        //col.Item().Padding(5)
                                        // .Text("PDF file is merged") // Replace with comment field if available
                                        // .FontSize(14)
                                        // .FontColor(Colors.Grey.Darken1);
                                    }


                                });
                            }
                        }

                        // Add page break if necessary
                        if (j < documentData.Count - 1 || i + 3 < imageData.Count)
                        {
                            column.Item().Element(e => e.PageBreak());
                        }
                    }
                }

            });

        }


        // public async Task<List<Dictionary<string, object>>> GetReportData(string formCode, string tableName, string recordId)
        public async Task<List<Dictionary<string, object>>> GetReportData(string formCode, string recordId, string userEmail, string reportType)
        {
            List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

            var keyValueMapWithGridLabelAndControlType = new List<Dictionary<string, object>>();

            try
            {
                var userDetails = await _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", userEmail);

                if (userDetails == null || userDetails.Count == 0)
                    return new List<Dictionary<string, object>>();

                string userSchema = userDetails[0]["UserSchemaName"]?.ToString();

                if (string.IsNullOrWhiteSpace(userSchema))
                    return new List<Dictionary<string, object>>();

                var originalTableName = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormCss", "FormName", "FormCode", formCode);

                if (string.IsNullOrWhiteSpace(originalTableName))
                    return new List<Dictionary<string, object>>();


                // ---------- GET ALL VISIBLE COLUMN ----------
                var gridVisibleColumns = await _pgSqlQueryExecutor.GetGridVisibleColumnList(userEmail, formCode);

                //var getJoinedTables = await _pgSqlQueryExecutor.GetJoinedTableList(userEmail, formCode, userSchema);

                // IMPORTANT: gridVisibleColumns must be pre-sanitized
                // Example: "first_name,last_name,email"
                // NEVER accept raw user input here
                string safeColumns = gridVisibleColumns;

                var result = new List<Dictionary<string, object>>();
                // long totalRowCount;

                await using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync();

                bool hasJsonDataColumn = false;
                await using (var hasJsonColCmd = new NpgsqlCommand(@"
                        SELECT EXISTS (
                            SELECT 1
                            FROM information_schema.columns
                            WHERE table_schema = @schema
                              AND table_name = @table
                              AND column_name = 'json_data'
                        );", connection))
                {
                    hasJsonColCmd.Parameters.AddWithValue("@schema", userSchema);
                    hasJsonColCmd.Parameters.AddWithValue("@table", originalTableName.ToLower());
                    hasJsonDataColumn = Convert.ToBoolean(await hasJsonColCmd.ExecuteScalarAsync());
                }

                string nestedJsonSelect = hasJsonDataColumn
                    ? $", {originalTableName}.json_data AS \"__NestedJsonData\""
                    : string.Empty;

                // ---------- DATA SQL ---------- AND created_at < @toDate + INTERVAL '1 day' , created_at As ""CreatedDate"" {getJoinedTables} {originalTableName}.created_by = @userEmail  AND
                string dataSql = $@"
                                           SELECT
                                               {originalTableName}.record_id AS ""RecordId""{nestedJsonSelect}, 
                                               {safeColumns} , {originalTableName}.created_by AS ""Created By"", {originalTableName}.created_date AS ""Created Date"" 
                                           FROM {userSchema}.{originalTableName} 
                                           
                                           WHERE {originalTableName}.is_active = TRUE 
                                             AND {originalTableName}.record_id = @recordId;
                                       ";

                // ================= DATA QUERY =================
                await using (var dataCmd = new NpgsqlCommand(dataSql, connection))
                {
                    dataCmd.Parameters.AddRange(new[]
                    {
                             new NpgsqlParameter("@formCode", NpgsqlDbType.Text)
                             {
                                 Value = formCode
                             },
                             new NpgsqlParameter("@userEmail", NpgsqlDbType.Text)
                             {
                                 Value = userEmail
                             },
                             new NpgsqlParameter("@recordId", NpgsqlDbType.Uuid)
                             {
                                 Value = new Guid(recordId)
                             }
                        });

                    await using var reader = await dataCmd.ExecuteReaderAsync();

                    // cache control types (VERY important for performance)
                    //var controlTypeCache = new Dictionary<string, string>();

                    while (await reader.ReadAsync())
                    {
                        var rowDict = new Dictionary<string, object>(StringComparer.OrdinalIgnoreCase);
                        JsonElement? nestedJsonRoot = null;

                        for (int i = 0; i < reader.FieldCount; i++)
                        {
                            string fieldName = reader.GetName(i);
                            object fieldValue = reader.IsDBNull(i) ? null : reader.GetValue(i);
                            string controlType = "";

                            if (fieldName == "__NestedJsonData")
                            {
                                nestedJsonRoot = ParseNestedJsonRoot(fieldValue?.ToString() ?? string.Empty);
                                continue;
                            }

                            // ---------- RecordId ----------
                            if (fieldName == "RecordId")
                            {
                                rowDict[fieldName] = fieldValue;
                                continue;
                            }

                            // ---------- Get ControlType ----------
                            controlType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormGridTableInfo", "ControlType", "FormFieldUniqueName", fieldName);

                            // Skip system/unknown columns not registered as form fields
                            if (string.IsNullOrWhiteSpace(controlType))
                                continue;

                            string rawValue = fieldValue?.ToString() ?? "";

                            if (IsMissingRawValue(rawValue) && nestedJsonRoot.HasValue &&
                                TryGetNestedScalarValue(nestedJsonRoot.Value, fieldName, out var nestedRawValue) &&
                                !IsMissingRawValue(nestedRawValue))
                            {
                                rawValue = nestedRawValue;
                            }

                            // ---------- DATE ----------
                            if (controlType == "date" && DateTime.TryParse(rawValue, out DateTime dateOnly))
                            {
                                rowDict[fieldName] = dateOnly.ToString("dd-MM-yyyy");
                            }

                            // ---------- DATETIME ----------
                            else if (controlType == "datetime")
                            {
                                if (DateTime.TryParse(rawValue, out DateTime dateTime))
                                    rowDict[fieldName] = dateTime.ToString("dd-MM-yyyy hh:mm:ss tt");
                                else
                                    rowDict[fieldName] = rawValue;
                            }

                            // ---------- TIME ----------
                            else if (controlType == "time" && DateTime.TryParse(rawValue, out DateTime time))
                            {
                                rowDict[fieldName] = time.ToString("hh:mm:ss tt", CultureInfo.InvariantCulture);
                            }

                            // ---------- CHECKBOX / TOGGLE ----------
                            else if (controlType == "checkbox" || controlType == "toggle")
                            {
                                rowDict[fieldName] = bool.TryParse(rawValue, out bool isChecked) ? (isChecked ? "Yes" : "No") : "No";
                            }

                            // ---------- Mat Radio Button ----------
                            else if (controlType == "radio")
                            {
                                if (long.TryParse(rawValue, out _))
                                {
                                     var displayText = await _optionResolver.ResolveSelectDisplayTextAsync(formCode, fieldName, rawValue);
                                    rowDict[fieldName] = displayText;
                                }
                                else
                                {
                                    rowDict[fieldName] = rawValue;
                                }
                            }

                            // ---------- Mat Select / Select ----------
                            else if (controlType == "select")
                            {
                                if (!string.IsNullOrWhiteSpace(rawValue))
                                {
                                    var displayText = await _optionResolver.ResolveSelectDisplayTextAsync(formCode, fieldName, rawValue);
                                    rowDict[fieldName] = displayText;
                                }
                                else
                                {
                                    rowDict[fieldName] = rawValue;
                                }
                            }

                            // ---------- Multiselect / Checkbox List ----------
                            else if (controlType == "multiselect")
                            {
                                if (Guid.TryParse(rawValue, out _))
                                {
                                    var displayText = await _optionResolver.ResolveMultiSelectDisplayTextAsync(formCode, fieldName, rawValue);
                                    rowDict[fieldName] = !string.IsNullOrEmpty(displayText) ? displayText : rawValue;
                                }
                                else
                                {
                                    rowDict[fieldName] = rawValue;
                                }
                            }

                            // ---------- File / Photo / Document controls  show original file names ----------
                            else if (controlType == "file" || controlType == "photowithcomment" ||
                                     controlType == "documentwithexpiration" || controlType == "documentwithexpirationandremarknote")
                            {
                                // Always look up by the form record's UUID + column name so ALL files for the column are returned.
                                // rawValue (the GUID stored in the form column) is only a join GUID for 'file'; for the other
                                // control types it stores an individual file UUID, so using it would return only one result.
                                var docs = await _fileUploadService.GetListOfRecordIdAndColumnName(formCode, recordId, fieldName);
                                if (docs != null && docs.Count > 0)
                                {
                                    var fileNames = docs
                                        .Select(d => System.IO.Path.GetFileName(d["OriginalFileName"]?.ToString() ?? ""))
                                        .Where(n => !string.IsNullOrEmpty(n))
                                        .ToList();
                                    rowDict[fieldName] = fileNames.Count > 0
                                        ? string.Join(", ", fileNames)
                                        : "(files attached  see below)";
                                }
                                else
                                {
                                    rowDict[fieldName] = "(no files)";
                                }
                            }

                            // ---------- DEFAULT ----------
                            else
                            {
                                rowDict[fieldName] = string.IsNullOrEmpty(rawValue) ? null : rawValue;
                            }

                        }

                        result.Add(rowDict);
                    }


                }

                if (reportType == "QR")
                {
                    result = await ConvertDataForQrCode(result);
                }

                return result;

            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in ExecuteOperation: {ex}");
                throw;
            }

        }

        public async Task<string> GetSelectedCheckBoxListData(string formCode, string recordId, string fileUploadColumnName, string userSchema = null)
        {
            try
            {
                string sql = @"SELECT load_data_in_dropdown FROM livegen.form_fields_information WHERE form_code = @formCode and form_field_unique_name = @fileUploadColumnName;";

                var getFieldDetails = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode),
                                                                         new NpgsqlParameter("@fileUploadColumnName", fileUploadColumnName));
                string[] loadDataInDropdown = null;

                if (getFieldDetails == null || getFieldDetails.Count == 0)
                {
                    return null;
                }
                else
                {
                    string getDropdown = getFieldDetails[0]["LoadDataInDropdown"]?.ToString();
                    loadDataInDropdown = getDropdown.Split('.');
                }


                string sql3 = $@"    SELECT string_agg(d.{loadDataInDropdown[1]}, ', ') AS ""DataText""
                                    FROM livegen.check_box_list_data c
                                    JOIN {userSchema}.{loadDataInDropdown[0]} d
                                        ON d.id = c.selected_item_id::int 
                                    WHERE c.record_id_for_table_join::uuid = @recordId::uuid
                                      AND c.checkbox_list_column_name = @fileUploadColumnName
                                      AND c.is_delete = false
                                      AND d.is_deleted = false;";

                var joinData = await _pgSqlQueryExecutor.ScalarAsync(sql3,
                                                                      new NpgsqlParameter("@recordId", new Guid(recordId)),
                                                                      new NpgsqlParameter("@fileUploadColumnName", fileUploadColumnName)
                                                                     );

                return joinData.ToString();
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }
        }       

        public async Task<List<Dictionary<string, string>>> GetJoinedColumnNameDataTextValue(string formCode, string fieldName, string fieldValue, string userSchema)
        {
            try
            {
                // ---------- Get dropdown mapping ----------
                string sql = @"
                    SELECT load_data_in_dropdown
                    FROM livegen.form_fields_information
                    WHERE form_code = @formCode
                      AND form_field_unique_name = @fieldName;
                ";

                var fieldDetails = await _pgSqlQueryExecutor.QueryListAsync(sql,
                                                                            new NpgsqlParameter("@formCode", formCode),
                                                                            new NpgsqlParameter("@fieldName", fieldName));

                if (fieldDetails == null || fieldDetails.Count == 0)
                    return null;

                string loadDropdown = fieldDetails[0]["LoadDataInDropdown"]?.ToString();
                if (string.IsNullOrWhiteSpace(loadDropdown))
                    return null;

                // Expected format: table.column
                string[] loadDataInDropdown = loadDropdown.Split('.');
                if (loadDataInDropdown.Length != 2)
                    return null;

                string tableName = loadDataInDropdown[0];
                string columnName = loadDataInDropdown[1];

                // ---------- Validate ID ----------
                if (!long.TryParse(fieldValue, out long idValue))
                    return null;

                // ---------- Fetch display text ----------
                string sql2 = $@"
                    SELECT {columnName} AS ""DataText""
                    FROM {userSchema}.{tableName}
                    WHERE id = @id
                      AND is_deleted = false;
                ";

                var dropdownOptions = await _pgSqlQueryExecutor.QueryListAsync(sql2,
                                                                                new NpgsqlParameter("@id", idValue));

                if (dropdownOptions == null || dropdownOptions.Count == 0)
                    return null;

                // ---------- Build response ----------
                var dataList = new List<Dictionary<string, string>>
                {
                    new Dictionary<string, string>
                    {
                        { "DataText", dropdownOptions[0]["DataText"]?.ToString() },
                        { "JointColumnName", columnName }
                    }
                };

                return dataList;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetJoinedColumnNameDataTextValue: {ex.Message}");
                throw;
            }
        }

        public async Task<List<Dictionary<string, string>>> GetMulitpleCheckBoxDataTextByRecordId(string formCode, string fieldName, string fieldValue, string userSchema)
        {
            try
            {
                string sql = @"SELECT load_data_in_dropdown FROM livegen.form_fields_information WHERE form_code = @formCode and form_field_unique_name = @fileUploadColumnName;";

                var getFieldDetails = await _pgSqlQueryExecutor.QueryListAsync(sql, new NpgsqlParameter("@formCode", formCode),
                                                                         new NpgsqlParameter("@fileUploadColumnName", fieldName));
                string[] loadDataInDropdown = null;

                if (getFieldDetails == null || getFieldDetails.Count == 0)
                {
                    return null;
                }
                else
                {
                    string getDropdown = getFieldDetails[0]["LoadDataInDropdown"]?.ToString();
                    loadDataInDropdown = getDropdown.Split('.');
                }


                string sql3 = $@"    SELECT string_agg(d.{loadDataInDropdown[1]}, ', ') AS ""DataText""
                                    FROM livegen.check_box_list_data c
                                    JOIN {userSchema}.{loadDataInDropdown[0]} d
                                        ON d.id = c.selected_item_id::int 
                                    WHERE c.record_id_for_table_join::uuid = @recordId::uuid
                                      AND c.checkbox_list_column_name = @fileUploadColumnName
                                      AND c.is_delete = false
                                      AND d.is_deleted = false;";

                var joinData = await _pgSqlQueryExecutor.ScalarAsync(sql3,
                                                                      new NpgsqlParameter("@recordId", new Guid(fieldValue)),
                                                                      new NpgsqlParameter("@fileUploadColumnName", fieldName)
                                                                     );

                //if (dropdownOptions == null || dropdownOptions.Count == 0)
                //    return null;

                // ---------- Build response ----------
                var dataList = new List<Dictionary<string, string>>
                    {
                        new Dictionary<string, string>
                        {
                            { "DataText", joinData.ToString() },
                            { "JointColumnName", loadDataInDropdown[1] }
                        }
                    };

                return dataList;
            }
            catch (Exception ex)
            {
                Debug.WriteLine($"Error in GetUserByIdAsync: {ex.Message}");
                throw;
            }

            //try
            //{
            //    // ---------- Get dropdown mapping ----------
            //    string sql = @"
            //        SELECT load_data_in_dropdown
            //        FROM livegen.form_fields_information
            //        WHERE form_code = @formCode
            //          AND form_field_unique_name = @fieldName;
            //    ";

            //    var fieldDetails = await _pgSqlQueryExecutor.QueryListAsync(sql,
            //                                                                new NpgsqlParameter("@formCode", formCode),
            //                                                                new NpgsqlParameter("@fieldName", fieldName));

            //    if (fieldDetails == null || fieldDetails.Count == 0)
            //        return null;

            //    string loadDropdown = fieldDetails[0]["LoadDataInDropdown"]?.ToString();
            //    if (string.IsNullOrWhiteSpace(loadDropdown))
            //        return null;

            //    // Expected format: table.column
            //    string[] loadDataInDropdown = loadDropdown.Split('.');
            //    if (loadDataInDropdown.Length != 2)
            //        return null;

            //    string tableName = loadDataInDropdown[0];
            //    string columnName = loadDataInDropdown[1];

            //    // ---------- Validate ID ----------
            //    if (!long.TryParse(fieldValue, out long idValue))
            //        return null;

            //    // ---------- Fetch display text ----------
            //    string sql2 = $@"
            //        SELECT {columnName} AS ""DataText""
            //        FROM {userSchema}.{tableName}
            //        WHERE id = @id
            //          AND is_deleted = false;
            //    ";

            //    var dropdownOptions = await _pgSqlQueryExecutor.QueryListAsync(sql2,
            //                                                                    new NpgsqlParameter("@id", idValue));

            //    if (dropdownOptions == null || dropdownOptions.Count == 0)
            //        return null;

            //    // ---------- Build response ----------
            //    var dataList = new List<Dictionary<string, string>>
            //    {
            //        new Dictionary<string, string>
            //        {
            //            { "DataText", dropdownOptions[0]["DataText"]?.ToString() },
            //            { "JointColumnName", columnName }
            //        }
            //    };

            //    return dataList;
            //}
            //catch (Exception ex)
            //{
            //    Debug.WriteLine($"Error in GetJoinedColumnNameDataTextValue: {ex.Message}");
            //    throw;
            //}
        }





        // List<Dictionary<string, object>> dataList = new List<Dictionary<string, object>>();

        //string? jsonDataOutput = null;

        //using (NpgsqlConnection connection = new NpgsqlConnection(_connectionString))
        //{
        //    await connection.OpenAsync();

        //    using (NpgsqlCommand command = new NpgsqlCommand("SP_GetDataForReport", connection))
        //    {
        //        command.CommandType = CommandType.StoredProcedure;
        //        command.Parameters.Add(new NpgsqlParameter("@Action", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = "GETJOINEDCOLUMNNAMEDATATEXTVALUE" });
        //        command.Parameters.Add(new NpgsqlParameter("@FormCode", NpgsqlTypes.NpgsqlDbType.Varchar, 128) { Value = formCode });
        //        command.Parameters.Add(new NpgsqlParameter("@FieldName", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = fieldName });
        //        command.Parameters.Add(new NpgsqlParameter("@FieldValue", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = fieldValue });
        //        //command.Parameters.Add(new NpgsqlParameter("@CheckBoxListColumnName", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = fileUploadColumnName });
        //        //command.Parameters.Add(new NpgsqlParameter("@JsonData", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Value = formOperation.JsonData });

        //        // Add output parameter for JSON data
        //        command.Parameters.Add(new NpgsqlParameter("@JsonOutput", NpgsqlTypes.NpgsqlDbType.Varchar, -1) { Direction = ParameterDirection.Output });

        //        await command.ExecuteNonQueryAsync();

        //        jsonDataOutput = command.Parameters["@JsonOutput"].Value.ToString();

        //        //using (SqlDataAdapter da = new SqlDataAdapter(command))
        //        //{
        //        //    DataSet ds = new DataSet();
        //        //    da.Fill(ds);

        //        //    if (ds.Tables.Count > 0 && ds.Tables[0].Rows.Count > 0)
        //        //    {
        //        //        foreach (DataRow row in ds.Tables[0].Rows)
        //        //        {
        //        //            Dictionary<string, object> rowDict = new Dictionary<string, object>();

        //        //            foreach (DataColumn column in ds.Tables[0].Columns)
        //        //            {
        //        //                object value = row[column];
        //        //                rowDict[column.ColumnName] = value == DBNull.Value ? null : value;
        //        //            }

        //        //            dataList.Add(rowDict);
        //        //        }
        //        //    }
        //        //}
        //    }

        //    await connection.CloseAsync();

        //    // var apiResult = new { apiData = dataList };

        //    return jsonDataOutput;
        //}

        //}



        public string GenerateHtmlTemplate()
        {
            var htmlContent = @"
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset='utf-8'>
                <title>Invoice</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 0; padding: 0; }
                    .invoice-box { max-width: 800px; margin: auto; padding: 30px; border: 1px solid #eee; box-shadow: 0 0 10px rgba(0, 0, 0, 0.15); }
                    .invoice-box table { width: 100%; line-height: inherit; text-align: left; border-collapse: collapse; }
                    .invoice-box table td { padding: 5px; vertical-align: top; }
                    .invoice-box table tr td:nth-child(2) { text-align: right; }
                    .invoice-box table tr.top table td { padding-bottom: 20px; }
                    .invoice-box table tr.top table td.title { font-size: 45px; line-height: 45px; color: #333; }
                    .invoice-box table tr.information table td { padding-bottom: 40px; }
                    .invoice-box table tr.heading td { background: #eee; border-bottom: 1px solid #ddd; font-weight: bold; }
                    .invoice-box table tr.details td { padding-bottom: 20px; }
                    .invoice-box table tr.item td { border-bottom: 1px solid #eee; }
                    .invoice-box table tr.item.last td { border-bottom: none; }
                    .invoice-box table tr.total td:nth-child(2) { border-top: 2px solid #eee; font-weight: bold; }
                </style>
            </head>
            <body>
                <div class='invoice-box'>
                    <table>
                        <tr class='top'>
                            <td colspan='2'>
                                <table>
                                    <tr>
                                        <td class='title'>
                                            <h1>Invoice</h1>
                                        </td>
                                        <td>
                                            Invoice #: 123<br>
                                            Created: January 1, 2023<br>
                                            Due: February 1, 2023
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <tr class='information'>
                            <td colspan='2'>
                                <table>
                                    <tr>
                                        <td>
                                            Your Company, Inc.<br>
                                            12345 Sunny Road<br>
                                            Sunnyville, CA 12345
                                        </td>
                                        <td>
                                            Customer Name<br>
                                            67890 Cloudy Street<br>
                                            Cloudyville, CA 67890
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <tr class='heading'>
                            <td>Payment Method</td>
                            <td>Check #</td>
                        </tr>
                        <tr class='details'>
                            <td>Check</td>
                            <td>1000</td>
                        </tr>
                        <tr class='heading'>
                            <td>Item</td>
                            <td>Price</td>
                        </tr>
                        <tr class='item'>
                            <td>Website design</td>
                            <td>$300.00</td>
                        </tr>
                        <tr class='item'>
                            <td>Hosting (3 months)</td>
                            <td>$75.00</td>
                        </tr>
                        <tr class='item last'>
                            <td>Domain name (1 year)</td>
                            <td>$10.00</td>
                        </tr>
                        <tr class='total'>
                            <td></td>
                            <td>Total: $385.00</td>
                        </tr>
                    </table>
                </div>
            </body>
            </html>";

            return htmlContent;
        }

        //public async Task<byte[]> MergePdfIntoDocumentAsync(string pdfFilePath, string formCode, string formName, string recordId)
        //{
        //    // Step 1: Generate the current document as PDF
        //    this._formCode = formCode;
        //    this._tableName = formName;
        //    this._recordId = recordId;
        //    var document = Document.Create(container =>
        //    {
        //        container.Page(page =>
        //        {
        //            page.Margin(15);
        //            page.Header().Height(100).Background(Colors.Grey.Lighten1).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeHeader);
        //            page.Content().Background(Colors.Grey.Lighten3).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeMainContent);
        //            page.Footer().Height(35).Background(Colors.Grey.Lighten1).PaddingVertical(10).PaddingHorizontal(10).Element(ComposeFooter);
        //        });
        //    });
        //    byte[] currentPdfBytes = document.GeneratePdf();

        //    // Step 2: Read the external PDF file
        //    PdfDocument inputPdf;
        //    using (var pdfStream = File.OpenRead(pdfFilePath))
        //    {
        //        inputPdf = PdfSharp.Pdf.IO.PdfReader.Open(pdfStream, PdfSharp.Pdf.IO.PdfDocumentOpenMode.Import);
        //    }

        //    // Step 3: Create a new PDF document and merge both
        //    PdfDocument outputPdf = new PdfDocument();

        //    // Add pages from current document
        //    using (var ms = new MemoryStream(currentPdfBytes))
        //    {
        //        var currentPdf = PdfSharp.Pdf.IO.PdfReader.Open(ms, PdfDocumentOpenMode.Import);
        //        for (int i = 0; i < currentPdf.PageCount; i++)
        //        {
        //            outputPdf.AddPage(currentPdf.Pages[i]);
        //        }
        //    }

        //    // Add pages from external PDF
        //    for (int i = 0; i < inputPdf.PageCount; i++)
        //    {
        //        outputPdf.AddPage(inputPdf.Pages[i]);
        //    }

        //    // Step 4: Save merged PDF to byte array
        //    using (var outStream = new MemoryStream())
        //    {
        //        outputPdf.Save(outStream, false);
        //        return outStream.ToArray();
        //    }
        //}

        public async Task<List<Dictionary<string, object>>> ConvertDataForQrCode(List<Dictionary<string, object>> dataList)
        {
            var result = new List<Dictionary<string, object>>();

            foreach (var item in dataList)
            {
                foreach (var kv in item)
                {
                    var column = kv.Key;
                    if (column.Equals("RecordId", StringComparison.OrdinalIgnoreCase))
                        continue;

                    // Fetch metadata in bulk (you should implement this method)
                    var gridLabels = await _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                        "FormGridTableInfo",
                        "GridLabel",
                        "FormFieldUniqueName",
                        column);

                    result.Add(new Dictionary<string, object>
                    {
                        ["fieldName"] = column,
                        ["value"] = kv.Value,
                        ["gridLabel"] = gridLabels
                    });
                }
            }

            return result;
        }


    }
}
