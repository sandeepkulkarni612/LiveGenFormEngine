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
using System.IO.Compression;
using System.Text;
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
        List<Dictionary<string, object>> documentData;
        List<Dictionary<string, object>> pdfFiles;
        string fileSecrateKey = String.Empty;
        string tempReportFolderName = String.Empty;
        string tempFilePath = String.Empty;
        PgSqlQueryExecutor _pgSqlQueryExecutor;
        FileUploadService _fileUploadService;
        ClientHelperUitilityService _clientHelperUitilityService;
        List<Dictionary<string, object>> userDetails = new();
        List<Dictionary<string, object>> clientDetails = new();
        List<Dictionary<string, object>> recordDetails = new();


        public PdfGenerationService(SqlConnectionService sqlConnectionService, AppSettingUtilityService appSettingUtilityService, FileUploadService fileUploadService,
            AppSettingUtilityService filePathUtilityService, PgSqlQueryExecutor pgSqlQueryExecutor, ClientHelperUitilityService clientHelperUitilityService)
        {
            QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;
            //ExcelPackage.License = new EPPlusLicenseContext(LicenseContext.NonCommercial);

            //  ExcelPackage.LicenseContext = LicenseContext.NonCommercial;
            _connectionString = sqlConnectionService.GetConnectionString();
            this.fileSecrateKey = filePathUtilityService.GetJwtSecretKey();// "shri-mahalaxmi-prasnna";
            this._uploadDirectory = appSettingUtilityService.GetFileUploadPath();
            this._clientIcons = appSettingUtilityService.GetClientIconsPath();
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
            _fileUploadService = fileUploadService;
            _clientHelperUitilityService = clientHelperUitilityService;

        }

        public async Task<(byte[] image, string filetype)> GenerateImage(string formCode, string formName, string recordId)
        {
            try
            {
                if (formName != null && recordId != null)
                {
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

                    if (imageList.Count > 1)
                    {
                        using (var memoryStream = new MemoryStream())
                        {
                            using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, true))
                            {
                                for (int i = 0; i < imageList.Count; i++)
                                {
                                    var imageEntry = archive.CreateEntry($"Page_{i + 1}.png", System.IO.Compression.CompressionLevel.Fastest);
                                    using (var entryStream = imageEntry.Open())
                                    using (var imageStream = new MemoryStream(imageList[i]))
                                    {
                                        await imageStream.CopyToAsync(entryStream);
                                    }
                                }
                            }
                            return (memoryStream.ToArray(), "zip");
                        }
                    }
                    else
                    {
                        return (await Task.FromResult(imageList.FirstOrDefault() ?? Array.Empty<byte>()), "png");
                    }
                }
                else
                {
                    return (await Task.FromResult(Encoding.UTF8.GetBytes("Form name and table name is missing")), "Error");
                }
            }
            catch (Exception ex)
            {
                return (await Task.FromResult(Encoding.UTF8.GetBytes(ex.Message)), "Error");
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
                if (!string.IsNullOrEmpty(formOperation.FormCode) && !string.IsNullOrEmpty(formOperation.TableName) && !string.IsNullOrEmpty(formOperation.RecordId))
                {
                    GetAssignedValue(formOperation);


                    bool isLandscape = false;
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

                            page.Header().Background(Colors.Grey.Lighten1).PaddingVertical(5).PaddingHorizontal(10).Element(ComposeHeader);

                            page.Content().Background(Colors.Grey.Lighten3).Element(ComposeMainContent);                                

                            page.Footer().Background(Colors.Grey.Lighten1).PaddingVertical(7).PaddingHorizontal(10).Element(ComposeFooter);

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
                            var imageData = await _fileUploadService.GetDocumentsByRecordId(this._formCode, data["RecordId"].ToString());
                            foreach (var imageDict in imageData)
                            {
                                var ext = System.IO.Path.GetExtension(imageDict["AzureFileName"]?.ToString() ?? string.Empty).ToLowerInvariant();
                                if (ext == ".pdf")
                                {
                                    var imagePath = imageDict["OriginalFileName"]?.ToString();
                                    var fileName = System.IO.Path.GetFileName(imagePath);

                                    // Add an attractive page indicating the file merging is starting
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

                                                col.Item().PaddingTop(10).Height(60).Image(this._clientIcons + "PDF_file_icon.png");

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

                                    var pdfFilePath = data["UploadPath"].ToString() + "" + data["AzureFileName"].ToString();

                                    tempFilePath = AESFileEncryptionUtilityService.getDecryptedFileFullPath(pdfFilePath, this.fileSecrateKey, tempReportFolderName.ToUpper()); // Use strong key 1m4eIt9O-=LyQLj/W3:Ihv5=(cj9mcb-pfN);

                                    Console.WriteLine("File decrypted successfully.");

                                    if (!string.IsNullOrEmpty(tempFilePath) && File.Exists(tempFilePath))
                                    {
                                        using (var pdfStream = File.OpenRead(tempFilePath))
                                        {
                                            var inputPdf = PdfReader.Open(pdfStream, PdfDocumentOpenMode.Import);
                                            for (int i = 0; i < inputPdf.PageCount; i++)
                                            {
                                                outputPdf.AddPage(inputPdf.Pages[i]);
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        //await document.ShowInCompanionAsync(12500);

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
                    return Encoding.UTF8.GetBytes("Form name and table name is missing");
                }
            }
            catch (Exception ex)
            {
                return Encoding.UTF8.GetBytes(ex.Message);
            }
        }

        void ComposeHeader(IContainer container)
        {

            try
            {
                // Get DB field data type (cached version is recommended)
                userDetails = _pgSqlQueryExecutor.GetSingleRowValueAsync("UserRegistration", "Email", this._userEmail.ToString()).GetAwaiter().GetResult();

                if (userDetails[0]["ClientCode"].ToString() != null)
                {
                    clientDetails = _clientHelperUitilityService.GetClientDetails(userDetails[0]["ClientCode"].ToString()).GetAwaiter().GetResult();
                }

            }
            catch (Exception ex)
            {
                throw;
            }


            container.Row(row =>
            {
                row.RelativeItem().Column(column =>
                {
                    // Title
                    column.Item().PaddingTop(2).AlignLeft().Text(text =>
                    {
                        text.Span(clientDetails[0]["OrganizationName"].ToString())
                            .FontSize(21)
                            .Bold()
                            .FontColor(Colors.Red.Darken1); // darker blue looks more professional
                    });

                    // Address
                    column.Item().PaddingTop(4).AlignLeft().Text(text =>
                    {
                        //text.Span("Address: ").SemiBold().FontColor(Colors.Grey.Darken3);
                        text.Span(clientDetails[0]["OfficeAddress"].ToString())
                            .FontColor(Colors.Blue.Darken2);
                    }); 

                    // Comapny Details
                    column.Item().PaddingTop(5).Row(row2 =>
                    {
                        row2.RelativeItem().AlignLeft()
                            .Text($"Contact No: " + clientDetails[0]["OfficeContact"].ToString())
                            .SemiBold()
                            .FontColor(Colors.Grey.Darken4);

                        row2.RelativeItem().AlignLeft()
                            .Text($"Support Email: " + clientDetails[0]["SupportMail"].ToString())
                            .SemiBold()
                            .FontColor(Colors.Grey.Darken4);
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

                row.ConstantItem(70)
                   .PaddingTop(5)
                   .PaddingBottom(5)
                   .Height(60)
                   .Image(this._clientIcons + "logo.png")
                   .FitArea();     //  keep image proportional inside available space
            });

        }

        void ComposeFooter(IContainer container)
        {
            var originalTableName = _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormCss", "FormReportNote", "FormCode", this._formCode).GetAwaiter().GetResult();

            container.Column(column =>
            {
                // Second row — left info and right page number
                column.Item().Row(row =>
                {
                    row.RelativeItem(80).AlignLeft().Text("Note -: " + originalTableName).FontSize(12).FontColor(Colors.Red.Darken4).SemiBold();

                    row.RelativeItem(20).AlignRight().PaddingRight(5).Text(text =>
                    {
                        text.Span("Page ");
                        text.CurrentPageNumber();
                        text.Span(" of ");
                        text.TotalPages();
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

                column.Item().PaddingBottom(3).Element(ImageGridContainer);


                if (this.documentData.Count > 0)
                {
                    column.Item().Element(e => e.PageBreak());

                    /// Image Containor
                    column.Item().PaddingTop(0).Element(ImageControlDetailsContainer);
                }


            });

        }

        void ReportTableHeaderContainer(IContainer container)
        {
            container.Background(Colors.Grey.Lighten1).Padding(5).Column(column =>
            {
              //  column.Item().Height(3);
                column.Item().AlignCenter().Text($"Project {this._tableName} Details").FontSize(16).Bold().FontColor(Colors.Blue.Medium);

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
                    header.Cell().Element(CellStyleHeader).PaddingLeft(5).PaddingBottom(5).Text("Sr No.");
                    header.Cell().Element(CellStyleHeader).PaddingBottom(5).Text("Headers");
                    header.Cell().Element(CellStyleHeader).PaddingBottom(5).Text("Data");
                });

                var tbldata = GetReportData(this._formCode, this._recordId, this._userEmail, "PDF").GetAwaiter().GetResult();
                recordDetails = tbldata;
                this.documentData = new List<Dictionary<string, object>>();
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
                                               "FormFieldsInformation",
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


                            if ((identifyThefileControl == "file" || identifyThefileControl == "photoWithComment" || identifyThefileControl == "documentWithExpiration" || identifyThefileControl == "documentWithExpirationAndRemarkNote")
                                 && column.Value != null && Guid.TryParse(column.Value.ToString(), out Guid guidValue2))
                            {
                                // Add some text
                                fieldValue = "Photo list of " + orignalFieldName + " is below";
                            }
                            else if (column.Key.ToString() == "record_id")
                            {
                                fieldValue = "Record Number";
                            }
                            else
                            {
                                fieldValue = column.Value;
                            }

                            table.Cell().Element(CellStyleRow).Text($"{fieldValue}");


                            localCounter++;

                            if (column.Key != "record_id" && Guid.TryParse(column.Value?.ToString(), out Guid guidValue))
                            {
                                // Synchronously get control type (should be refactored to async if possible)
                                //string getControlTypeText = GetControlType(this._formCode, column.Key).GetAwaiter().GetResult();

                                //if (!string.IsNullOrEmpty(identifyThefileControl) && identifyThefileControl == "mat-checkbox-list")
                                //{
                                //    string getDataColumnName = GetJoinedColumnName(this._formCode, column.Key).GetAwaiter().GetResult();

                                //    string getDropdownDataValues = GetSelectedCheckBoxListData(this._formCode, column.Value.ToString(), column.Key).GetAwaiter().GetResult();

                                //    var dict = (IDictionary<string, object>)tbldata[i];
                                //    if (dict.ContainsKey(getDataColumnName))
                                //    {
                                //        dict[getDataColumnName] = getDropdownDataValues; // update value
                                //    }
                                //}
                                //else 
                                if (!string.IsNullOrEmpty(identifyThefileControl) &&
                                         (identifyThefileControl == "file" || identifyThefileControl == "photoWithComment" || identifyThefileControl == "documentWithExpiration" || identifyThefileControl == "documentWithExpirationAndRemarkNote"))
                                {
                                    this._reportRecordId = guidValue.ToString();
                                    this._imageColumnName = column.Key.ToString();

                                    var rowDetails = new Dictionary<string, object>
                                        {
                                            { "RecordId", this._reportRecordId },
                                            { "ImageColumnName", this._imageColumnName },
                                            { "ControlType", identifyThefileControl }
                                        };

                                    this.documentData.Add(rowDetails);
                                }
                            }

                        }
                    }
                }

                static IContainer CellStyleHeader(IContainer container)
                {
                    return container.DefaultTextStyle(x => x.SemiBold()).PaddingVertical(2).BorderBottom(1).BorderColor(Colors.Black);
                }

                static IContainer CellStyleRow(IContainer container)
                {
                    return container.BorderBottom(1).BorderColor(Colors.Grey.Lighten2).PaddingVertical(5);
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


            container.ExtendHorizontal()   // 👈 Important
                     .Background(Colors.Grey.Lighten3)
                     .AlignLeft()
                     .Column(column =>
                     {
                         column.Item().Height(5);

                         column.Item()
                             .ExtendHorizontal()   // 👈 Important
                             .Background(Colors.Grey.Lighten1)
                             .Padding(5)
                             .AlignLeft()
                             .Text($"{this._tableName} Description")
                             .FontSize(14)
                             .Bold()
                             .FontColor(Colors.Grey.Darken4);

                         column.Item()
                             .ExtendHorizontal()   // 👈 Important
                             .PaddingLeft(5).PaddingTop(3)
                             .Text(reportDescription)
                             .FontSize(13)
                             .FontColor(Colors.Grey.Darken1);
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
            container.Background(Colors.Grey.Lighten3).PaddingTop(0).Column(column =>
            {
                this.tempReportFolderName = Guid.NewGuid().ToString().ToUpper();
                for (var j = 0; j < this.documentData.Count; j++)
                {
                    var imageData = _fileUploadService.GetListOfRecordIdAndColumnName(this._formCode, (string)documentData[j]["RecordId"], (string)documentData[j]["ImageColumnName"]).Result;

                    for (var i = 0; i < imageData.Count; i += 3)
                    {

                        string orignalFieldName = _pgSqlQueryExecutor.GetSingleColumnValueAsync(
                                                    "FormGridTableInfo",
                                                    "GridLabel",
                                                    "FormFieldUniqueName",
                                                    (string)documentData[j]["ImageColumnName"]
                                                ).GetAwaiter().GetResult();
                        column.Spacing(2);
                        // Image section header
                        column.Item().PaddingTop(0).PaddingBottom(5).AlignCenter()
                            .Text("Photo list Of " + orignalFieldName)
                            .FontSize(19).Bold().Underline();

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
                                        if (ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".gif" || ext == ".bmp" || ext == ".webp" || ext == ".tiff")
                                        {

                                            col.Item().PaddingBottom(5)
                                            .Text("Photo " + (index + 1))
                                            .AlignCenter()
                                            .FontSize(14)
                                            .Bold();

                                            var filePath = imageData[index]["UploadPath"].ToString() + "" + imageData[index]["AzureFileName"].ToString();

                                            tempFilePath = AESFileEncryptionUtilityService.getDecryptedFileFullPath(filePath, this.fileSecrateKey, tempReportFolderName); // Use strong key 1m4eIt9O-=LyQLj/W3:Ihv5=(cj9mcb-pfN);
                                            Console.WriteLine("File decrypted successfully.");

                                            col.Item().PaddingBottom(5)
                                              .Image(tempFilePath ?? string.Empty);
                                        }
                                        else
                                        {

                                            col.Item().PaddingBottom(5)
                                            .Text("PDF " + (index + 1))
                                            .AlignCenter()
                                            .FontSize(14)
                                            .Bold();


                                            col.Item().PaddingBottom(5)
                                              .Image(this._clientIcons + "PDF_file_icon.png");

                                            // Accumulate PDFs instead of replacing - add to list
                                            if (this.pdfFiles == null)
                                                this.pdfFiles = new List<Dictionary<string, object>>();
                                            this.pdfFiles.Add(imageData[index]);
                                        }

                                        col.Item().PaddingBottom(5)
                                            .AlignCenter()
                                            .Text(DateTime.Now.ToString("dd-MM-yyyy hh:mm tt"))
                                            .FontSize(12)
                                            .FontColor(Colors.Grey.Darken1);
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

                                        if ((string)documentData[j]["ControlType"].ToString() == "photoWithComment")
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                            .Text("Photo " + (index + 1) + " Comment")
                                            .FontSize(14)
                                            .Bold();

                                            // With this corrected version:
                                            string textValue = imageData[index]["FileComment"] == null ? "" : imageData[index]["FileComment"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(Colors.Grey.Darken1);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentWithExpiration")
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                            .Text("Document " + (index + 1) + " Expiration")
                                            .FontSize(14)
                                            .Bold();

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
                                                //.Text(Path.GetFileName(imageData[index]["ImagePath"].ToString())) // Replace with comment field if available 
                                                //  .Text(System.IO.Path.GetFileName(imageData[index]["OrignalFileName"].ToString()))
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(Colors.Grey.Darken1);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentWithExpirationAndRemarkNote")
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                            .Text("Document " + (index + 1) + " Expiration With Remark Note")
                                            .FontSize(14)
                                            .Bold();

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
                                                //.Text(Path.GetFileName(imageData[index]["ImagePath"].ToString())) // Replace with comment field if available 
                                                //  .Text(System.IO.Path.GetFileName(imageData[index]["OrignalFileName"].ToString()))
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(Colors.Grey.Darken1);

                                            // With this corrected version:
                                            string textValue = imageData[index]["FileComment"] == null ? "" : imageData[index]["FileComment"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(Colors.Grey.Darken1);
                                        }
                                        else
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                            .Text("Photo " + (index + 1) + " File Name")
                                            .FontSize(14)
                                            .Bold();

                                            string textValue = imageData[index]["OriginalFileName"] == null ? "" : imageData[index]["OriginalFileName"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(Colors.Grey.Darken1);
                                        }

                                    }
                                    else
                                    {

                                        if ((string)documentData[j]["ControlType"].ToString() == "photoWithComment")
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                           .Text("PDF file " + (index + 1) + " Comment")
                                           .FontSize(14)
                                           .Bold();

                                            // With this corrected version:
                                            string textValue = imageData[index]["FileComment"] == null ? "" : imageData[index]["FileComment"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(Colors.Grey.Darken1);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentWithExpiration")
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                           .Text("Document " + (index + 1) + " Expiration")
                                           .FontSize(14)
                                           .Bold();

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
                                               //.Text(Path.GetFileName(imageData[index]["ImagePath"].ToString())) // Replace with comment field if available 
                                               //  .Text(System.IO.Path.GetFileName(imageData[index]["OrignalFileName"].ToString()))
                                               .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(Colors.Grey.Darken1);
                                        }
                                        else if ((string)documentData[j]["ControlType"].ToString() == "documentWithExpirationAndRemarkNote")
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                           .Text("Document Expiration " + (index + 1) + " With Comment")
                                           .FontSize(14)
                                           .Bold();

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
                                                //.Text(Path.GetFileName(imageData[index]["ImagePath"].ToString())) // Replace with comment field if available 
                                                //  .Text(System.IO.Path.GetFileName(imageData[index]["OrignalFileName"].ToString()))
                                                .Text("Expiration Between from " + fromDate + " To " + toDate)
                                                .FontSize(14)
                                                .FontColor(Colors.Grey.Darken1);

                                            // With this corrected version:
                                            string textValue = imageData[index]["FileComment"] == null ? "" : imageData[index]["FileComment"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(Colors.Grey.Darken1);
                                        }
                                        else
                                        {
                                            col.Item().Background(Colors.Grey.Lighten1).Padding(5)
                                           .Text("PDF " + (index + 1) + " File Name")
                                           .FontSize(14)
                                           .Bold();

                                            string textValue = imageData[index]["OriginalFileName"] == null ? "" : imageData[index]["OriginalFileName"].ToString();
                                            col.Item().Padding(5)
                                             .Text(textValue)//.Text("Comment On Photo") // Replace with comment field if available
                                             .FontSize(14)
                                             .FontColor(Colors.Grey.Darken1);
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

                var getJoinedTables = await _pgSqlQueryExecutor.GetJoinedTableList(userEmail, formCode, userSchema);

                // IMPORTANT: gridVisibleColumns must be pre-sanitized
                // Example: "first_name,last_name,email"
                // NEVER accept raw user input here
                string safeColumns = gridVisibleColumns;

                // ---------- DATA SQL ---------- AND created_at < @toDate + INTERVAL '1 day' , created_at As ""CreatedDate""
                string dataSql = $@"
                                           SELECT
                                               {originalTableName}.record_id AS ""RecordId"", 
                                               {safeColumns} 
                                           FROM {userSchema}.{originalTableName} 
                                           {getJoinedTables}
                                           WHERE {originalTableName}.created_by = @userEmail
                                             AND {originalTableName}.is_active = TRUE 
                                             AND {originalTableName}.record_id = @recordId;
                                       ";



                var result = new List<Dictionary<string, object>>();
                // long totalRowCount;

                await using var connection = new NpgsqlConnection(_connectionString);
                await connection.OpenAsync();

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

                        for (int i = 0; i < reader.FieldCount; i++)
                        {
                            string fieldName = reader.GetName(i);
                            object fieldValue = reader.GetValue(i).ToString();
                            string controlType = "";

                            // ---------- Get ControlType with cache ----------
                            if (fieldName == "RecordId")
                            {
                                rowDict[fieldName] = string.IsNullOrEmpty(fieldValue.ToString()) ? null : fieldValue;
                                continue;
                            }
                            else
                            {
                                controlType = await _pgSqlQueryExecutor.GetSingleColumnValueAsync("FormFieldsInformation", "ControlType", "FormFieldUniqueName", fieldName);

                                string checkFieldIsJoinedOrNot = await _pgSqlQueryExecutor.IdentifyJoinColumnNames("FormFieldsInformation", "FormCode", "FormFieldUniqueName", fieldName, formCode);

                                if (checkFieldIsJoinedOrNot == null)
                                {
                                    continue;
                                }
                            }


                            // ---------- DATE ----------
                            if (controlType == "date-picker" && DateTime.TryParse(fieldValue.ToString(), out DateTime dateOnly))
                            {
                                rowDict[fieldName] = dateOnly.ToString("dd-MM-yyyy");
                            }

                            // ---------- DATETIME ----------
                            else if (controlType == "mat-date-picker" || fieldName == "CreatedAt")
                            {
                                if (DateTime.TryParse(fieldValue.ToString(), out DateTime dateTime))
                                {
                                    rowDict[fieldName] = dateTime.ToString("dd-MM-yyyy hh:mm:ss tt");
                                }
                            }

                            // ---------- TIME ----------
                            else if (controlType == "time-picker" && DateTime.TryParse(fieldValue.ToString(), out DateTime time))
                            {
                                rowDict[fieldName] = time.ToString("hh:mm:ss tt");
                            }

                            // ---------- CHECKBOX ----------
                            else if (controlType == "mat-checkbox")
                            {
                                rowDict[fieldName] = bool.TryParse(fieldValue.ToString(), out bool isChecked) ? (isChecked ? "Yes" : "No") : "No";
                            }

                            // ---------- Mat Radio Button ----------
                            else if (controlType == "mat-radio-button" && long.TryParse(fieldValue.ToString(), out _))
                            {

                                List<Dictionary<string, string>> textValue = await GetJoinedColumnNameDataTextValue(formCode, fieldName, fieldValue.ToString(), userSchema);

                                if (textValue != null && textValue.Count > 0)
                                {
                                    rowDict[fieldName] = fieldValue;

                                    string jointColumnName = textValue[0]["JointColumnName"];

                                    rowDict[jointColumnName] = textValue[0]["DataText"];

                                }
                            }

                            // ---------- Mat Select ----------
                            else if (controlType == "mat-select" && long.TryParse(fieldValue.ToString(), out _))
                            {
                                List<Dictionary<string, string>> textValue = await GetJoinedColumnNameDataTextValue(formCode, fieldName, fieldValue.ToString(), userSchema);

                                if (textValue != null && textValue.Count > 0)
                                {
                                    rowDict[fieldName] = fieldValue;

                                    string jointColumnName = textValue[0]["JointColumnName"];

                                    rowDict[jointColumnName] = textValue[0]["DataText"];

                                }
                            }

                            // ---------- Multiple CHECKBOX List ----------
                            else if (controlType == "mat-checkbox-list" && Guid.TryParse(fieldValue.ToString(), out _))
                            {
                                List<Dictionary<string, string>> textValue = await GetMulitpleCheckBoxDataTextByRecordId(formCode, fieldName, fieldValue.ToString(), userSchema);

                                if (textValue != null && textValue.Count > 0)
                                {
                                    rowDict[fieldName] = fieldValue;

                                    string jointColumnName = textValue[0]["JointColumnName"];

                                    rowDict[jointColumnName] = textValue[0]["DataText"];

                                }
                            }
                            //if ((controlType == "file" || controlType == "photoWithComment" || controlType == "documentWithExpiration" || controlType == "documentWithExpirationAndRemarkNote") && fieldName != null && Guid.TryParse(fieldValue.ToString(), out Guid guidValue2))
                            //{
                            //    var imageData = this.pdfGenerationService.GetPhotoImages(formCode, fieldValue, column?.ToString()).Result;
                            //    string fileList = "";
                            //    for (int i = 0; i < imageData.Count; i++)
                            //    {
                            //        if (prod)
                            //        {
                            //            //fileList += "https://localhost:7069/api/FileUpload/DownloadFile/"
                            //            fileList += "https://livegenformengine.com/api/FileUpload/DownloadFile/"
                            //                         + formCode + "/"
                            //                         + imageData[i]["RecordGuid"].ToString()
                            //                         + imageData[i]["FileExtenssion"].ToString()
                            //                         // + imageData[i]["OrignalFileName"].ToString()
                            //                         + " , \n\n ";
                            //        }
                            //        else
                            //        {
                            //            fileList += "https://localhost:7257/api/FileUpload/DownloadFile/"
                            //                         //fileList += Environment.UserDomainName + "/api/FileUpload/DownloadFile/"
                            //                         + formCode + "/"
                            //                         + imageData[i]["RecordGuid"].ToString()
                            //                         + imageData[i]["FileExtenssion"].ToString()
                            //                         // + imageData[i]["OrignalFileName"].ToString()
                            //                         + " , \n\n ";
                            //        }

                            //    }
                            //    // Add some text
                            //    rowDict[fieldName] = "List of Documents <br> " + "" + fileList + "";
                            //}
                            // ---------- DEFAULT ----------
                            else
                                    {
                                rowDict[fieldName] = string.IsNullOrEmpty(fieldValue.ToString()) ? null : fieldValue;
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

        //    // var apiResult = new { apidata = dataList };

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