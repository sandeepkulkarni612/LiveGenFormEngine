
using Microsoft.AspNetCore.Mvc;
using Adobe.PDFServicesSDK.pdfjobs.parameters.exportpdf;
using Adobe.PDFServicesSDK.auth;
using Adobe.PDFServicesSDK.exception;
using Adobe.PDFServicesSDK.io;
using Adobe.PDFServicesSDK.pdfjobs.jobs;
using Adobe.PDFServicesSDK.pdfjobs.results;
using Adobe.PDFServicesSDK;
using log4net.Config;
using log4net.Repository;
using System.Reflection;
using log4net;
using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using LiveGenFormEngineServer.UtilityHelper;


namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class ReportController : ControllerBase
    {

        private readonly string _connectionString;
        private readonly IConfiguration _configuration;
        private readonly JwtTokenGenerationService _tokenGenerationService;
        private readonly PdfGenerationService _pdfGenerationService;

        private readonly AppSettingUtilityService _filePathUtilityService;
        private static ILog log = LogManager.GetLogger(typeof(Program));
       // string _reportDirectory;
        private readonly string _clientId;
        private readonly string _clientSecret;


        public ReportController(SqlConnectionService sqlConnectionService, IConfiguration configurationForJwt,
                                JwtTokenGenerationService tokenGenerationService,
                                PdfGenerationService pdfGenerationService, IConfiguration reportConfiguration,
                                AppSettingUtilityService filePathUtilityService)
        {
            this._connectionString = sqlConnectionService.GetConnectionString();
            this._configuration = configurationForJwt;
            this._tokenGenerationService = tokenGenerationService;
            this._pdfGenerationService = pdfGenerationService;
            this._clientId = filePathUtilityService.GetClientIdOfAdobePDFReportConvert();
            this._clientSecret = filePathUtilityService.GetClientSecretOfAdobePDFReportConvert();           
            this._filePathUtilityService = filePathUtilityService;

        }
        static void ConfigureLogging()
        {
            ILoggerRepository logRepository = LogManager.GetRepository(Assembly.GetEntryAssembly());
            XmlConfigurator.Configure(logRepository, new FileInfo("log4net.config"));
        }

        static void MakeDirectoryEmpty(string directoryPath)
        {
            if (Directory.Exists(directoryPath))
            {
                foreach (string file in Directory.GetFiles(directoryPath))
                {
                    System.IO.File.Delete(file);
                }
                Console.WriteLine("All files deleted successfully.");
            }
            else
            {
                Console.WriteLine("Directory does not exist.");
            }
        }


        [HttpGet("Generate-Html-To-pdf")]
        public async Task<IActionResult> GenerateHtmlToPdf()
        {
            byte[] pdf = await _pdfGenerationService.GenerateHtmlToPdfAsync();
            string filename = "sample_Html_To_PDF_report.pdf";
            return File(pdf, "application/pdf", filename);
        }

        //[HttpPost("ExportToImage")]
        //public async Task<IActionResult> ExportToImage(Report report)
        //{
        //    try
        //    {
        //        if (this._reportDirectory != null)
        //        {
        //            ReportController.MakeDirectoryEmpty(this._reportDirectory);
        //        }


        //        if (string.IsNullOrEmpty(report.FormName) || string.IsNullOrEmpty(report.RecordId))
        //        {
        //            return BadRequest("FormName and RecordId are required.");
        //        }

        //        (byte[] image, string filetype) = await _pdfGenerationService.GenerateImage(report.FormCode, report.FormName, report.RecordId);

        //        if (filetype == "zip")
        //        {
        //            string imageFilename = $"{report.RecordId}_{report.FormName}.zip";
        //            //string imagePath = Path.Combine("Reports", imageFilename);
        //            string imagePath = this._reportDirectory + imageFilename;
        //            return File(image, "application/zip", imageFilename);
        //        }
        //        else if (filetype == "png")
        //        {
        //            string imageFilename = $"{report.RecordId}_{report.FormName}.png";
        //            //string imagePath = Path.Combine("Reports", imageFilename);
        //            string imagePath = this._reportDirectory + imageFilename;
        //            return File(image, "image/jpeg", imageFilename);
        //        }
        //        else
        //        {
        //            return BadRequest("Unsupported file format.");
        //        }

        //    }
        //    catch (ArgumentException ex)
        //    {
        //        return BadRequest(ex.Message);
        //    }
        //    catch (Exception ex)
        //    {
        //        return StatusCode(500, $"Internal server error: {ex.Message}");
        //    }


        //}

        [HttpPost("ExportToPDF")]
        public async Task<IActionResult> ExportToPDF(FormOperation formOperation)
        {
            try
            {
                string reportDirectory = this._filePathUtilityService.GetReportFilePath();
                if (reportDirectory != null)
                {
                    ReportController.MakeDirectoryEmpty(reportDirectory);
                }

                if (string.IsNullOrEmpty(formOperation.TableName) || string.IsNullOrEmpty(formOperation.RecordId))
                {
                    return BadRequest("FormName and RecordId are required.");
                }
                // report.FormName = "User Registration";
                //report.RecordId = "F99DFA25-FAF2-4018-BB85-A1D8679BF8B5";
                byte[] pdf = await _pdfGenerationService.GeneratePdfAsync(formOperation);
                string filename = $"{formOperation.RecordId}_{formOperation.TableName}.pdf";

                if (!Directory.Exists(reportDirectory) && reportDirectory != null)
                {
                    // Ensure the directory exists
                    Directory.CreateDirectory(reportDirectory);
                }

                // string filePath = Path.Combine("Reports", filename);
                string filePath = reportDirectory + filename;

                // Save the file to the specified path
                await System.IO.File.WriteAllBytesAsync(filePath, pdf);

                // Clean up temporary files
                if (System.IO.File.Exists(filePath))
                {
                    string directoryPath = System.IO.Path.GetDirectoryName(filePath);
                    if (Directory.Exists(directoryPath))
                    {
                        Directory.Delete(directoryPath, true);  // true = delete recursively
                        Console.WriteLine("Temporary files deleted successfully.");
                    }

                }



                return File(pdf, "application/pdf", filename);
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        //[HttpPost("ExportToWord")]
        //public async Task<IActionResult> ExportToWord(Report report)
        //{
        //    //Configure the logging
        //    ConfigureLogging();
        //    try
        //    {
        //        if (this._reportDirectory != null)
        //        {
        //            ReportController.MakeDirectoryEmpty(this._reportDirectory);
        //        }

        //        if (string.IsNullOrEmpty(report.FormName) || string.IsNullOrEmpty(report.RecordId))
        //        {
        //            return BadRequest("FormName and RecordId are required.");
        //        }
        //        //  report.FormName = "User Registration";
        //        //  report.RecordId = "CCE87AA9-98F0-420E-917D-340BE010BDB4";
        //        await this.ExportToPDF(report);

        //        //string clientId = Environment.GetEnvironmentVariable("client_id");
        //        //string clientSecret = Environment.GetEnvironmentVariable("client_secret");

        //        //if (string.IsNullOrEmpty(clientId) || string.IsNullOrEmpty(clientSecret))
        //        //{
        //        //    throw new ArgumentException("Client Id and Client Secret must be set.");
        //        //}

        //        Adobe.PDFServicesSDK.auth.ICredentials credentials = new ServicePrincipalCredentials(this._clientId, this._clientSecret);

        //        // Creates a PDF Services instance
        //        PDFServices pdfServices = new PDFServices(credentials);

        //        // Creates an asset from source file and upload
        //        //using Stream inputStream = System.IO.File.OpenRead(Directory.GetCurrentDirectory() + $"/Reports/{report.RecordId}_{report.FormName}.pdf");
        //        using Stream inputStream = System.IO.File.OpenRead(this._reportDirectory + $"{report.RecordId}_{report.FormName}.pdf");
        //        IAsset asset = pdfServices.Upload(inputStream, PDFServicesMediaType.PDF.GetMIMETypeValue());

        //        // Create parameters for the job
        //        ExportPDFParams exportPDFParams = ExportPDFParams.ExportPDFParamsBuilder(ExportPDFTargetFormat.DOC)

        //            .Build();

        //        // Creates a new job instance
        //        ExportPDFJob exportPDFJob = new ExportPDFJob(asset, exportPDFParams);

        //        // Submits the job and gets the job result
        //        String location = await Task.Run(() => pdfServices.Submit(exportPDFJob));
        //        PDFServicesResponse<ExportPDFResult> pdfServicesResponse =
        //            await Task.Run(() => pdfServices.GetJobResult<ExportPDFResult>(location, typeof(ExportPDFResult)));

        //        // Get content from the resulting asset(s)
        //        IAsset resultAsset = pdfServicesResponse.Result.Asset;
        //        StreamAsset streamAsset = await Task.Run(() => pdfServices.GetContent(resultAsset));

        //        // Creating output streams and copying stream asset's content to it
        //        //Stream outputStream = System.IO.File.OpenWrite(Directory.GetCurrentDirectory() + $"/Reports/{report.RecordId}_{report.FormName}.doc");
        //        //await streamAsset.Stream.CopyToAsync(outputStream);
        //        //outputStream.Close();

        //        // return File(outputStream, "application/pdf", $"{report.RecordId}_{report.FormName}.doc");
        //        // Creating output streams and copying stream asset's content to it
        //        Stream outputStream = new MemoryStream();
        //        await streamAsset.Stream.CopyToAsync(outputStream);
        //        outputStream.Position = 0;

        //        return File(outputStream, "application/msword", $"{report.RecordId}_{report.FormName}.doc");
        //        // return Ok("PDF successfully converted to Word document.");
        //    }
        //    catch (ServiceUsageException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "Service usage exception occurred.");
        //    }
        //    catch (ServiceApiException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "Service API exception occurred.");
        //    }
        //    catch (SDKException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "SDK exception occurred.");
        //    }
        //    catch (IOException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "IO exception occurred.");
        //    }
        //    catch (Exception ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "An unexpected error occurred.");
        //    }
        //}

        //[HttpPost("ExportToRTF")]
        //public async Task<IActionResult> ExportToRTF(Report report)
        //{
        //    //Configure the logging
        //    ConfigureLogging();
        //    try
        //    {
        //        if (this._reportDirectory != null)
        //        {
        //            ReportController.MakeDirectoryEmpty(this._reportDirectory);
        //        }

        //        if (string.IsNullOrEmpty(report.FormName) || string.IsNullOrEmpty(report.RecordId))
        //        {
        //            return BadRequest("FormName and RecordId are required.");
        //        }

        //        //  report.FormName = "User Registration";
        //        //  report.RecordId = "CCE87AA9-98F0-420E-917D-340BE010BDB4";
        //        await this.ExportToPDF(report);

        //        //string clientId = Environment.GetEnvironmentVariable("client_id");
        //        //string clientSecret = Environment.GetEnvironmentVariable("client_secret");

        //        //if (string.IsNullOrEmpty(clientId) || string.IsNullOrEmpty(clientSecret))
        //        //{
        //        //    throw new ArgumentException("Client Id and Client Secret must be set.");
        //        //}

        //        Adobe.PDFServicesSDK.auth.ICredentials credentials = new ServicePrincipalCredentials(this._clientId, this._clientSecret);

        //        // Creates a PDF Services instance
        //        PDFServices pdfServices = new PDFServices(credentials);

        //        // Creates an asset from source file and upload
        //        //using Stream inputStream = System.IO.File.OpenRead(Directory.GetCurrentDirectory() + $"/Reports/{report.RecordId}_{report.FormName}.pdf");
        //        using Stream inputStream = System.IO.File.OpenRead(this._reportDirectory + $"{report.RecordId}_{report.FormName}.pdf");
        //        IAsset asset = pdfServices.Upload(inputStream, PDFServicesMediaType.PDF.GetMIMETypeValue());

        //        // Create parameters for the job
        //        ExportPDFParams exportPDFParams = ExportPDFParams.ExportPDFParamsBuilder(ExportPDFTargetFormat.RTF)
        //            .Build();

        //        // Creates a new job instance
        //        ExportPDFJob exportPDFJob = new ExportPDFJob(asset, exportPDFParams);

        //        // Submits the job and gets the job result
        //        String location = await Task.Run(() => pdfServices.Submit(exportPDFJob));
        //        PDFServicesResponse<ExportPDFResult> pdfServicesResponse =
        //            await Task.Run(() => pdfServices.GetJobResult<ExportPDFResult>(location, typeof(ExportPDFResult)));

        //        // Get content from the resulting asset(s)
        //        IAsset resultAsset = pdfServicesResponse.Result.Asset;
        //        StreamAsset streamAsset = await Task.Run(() => pdfServices.GetContent(resultAsset));

        //        //// Creating output streams and copying stream asset's content to it
        //        //Stream outputStream = System.IO.File.OpenWrite(Directory.GetCurrentDirectory() + $"/Reports/{report.RecordId}_{report.FormName}.rtf");
        //        //await streamAsset.Stream.CopyToAsync(outputStream);
        //        //outputStream.Close();

        //        //return Ok("PDF successfully converted to Word document.");
        //        Stream outputStream = new MemoryStream();
        //        await streamAsset.Stream.CopyToAsync(outputStream);
        //        outputStream.Position = 0;

        //        return File(outputStream, "application/msword", $"{report.RecordId}_{report.FormName}.rtf");
        //    }
        //    catch (ServiceUsageException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "Service usage exception occurred.");
        //    }
        //    catch (ServiceApiException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "Service API exception occurred.");
        //    }
        //    catch (SDKException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "SDK exception occurred.");
        //    }
        //    catch (IOException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "IO exception occurred.");
        //    }
        //    catch (Exception ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "An unexpected error occurred.");
        //    }
        //}


        //[HttpPost("ExportToExcel")]
        //public async Task<IActionResult> ExportToExcel(Report report)
        //{
        //    //Configure the logging
        //    ConfigureLogging();
        //    try
        //    {
        //        if (this._reportDirectory != null)
        //        {
        //            ReportController.MakeDirectoryEmpty(this._reportDirectory);
        //        }

        //        if (string.IsNullOrEmpty(report.FormName) || string.IsNullOrEmpty(report.RecordId))
        //        {
        //            return BadRequest("FormName and RecordId are required.");
        //        }
        //        //report.FormName = "User Registration";
        //        //report.RecordId = "CCE87AA9-98F0-420E-917D-340BE010BDB4";
        //        await this.ExportToPDF(report);

        //        //string clientId = Environment.GetEnvironmentVariable("client_id");
        //        //string clientSecret = Environment.GetEnvironmentVariable("client_secret");

        //        //if (string.IsNullOrEmpty(clientId) || string.IsNullOrEmpty(clientSecret))
        //        //{
        //        //    throw new ArgumentException("Client Id and Client Secret must be set.");
        //        //}

        //        Adobe.PDFServicesSDK.auth.ICredentials credentials = new ServicePrincipalCredentials(this._clientId, this._clientSecret);

        //        // Creates a PDF Services instance
        //        PDFServices pdfServices = new PDFServices(credentials);

        //        // Creates an asset from source file and upload
        //        //using Stream inputStream = System.IO.File.OpenRead(Directory.GetCurrentDirectory() + $"/Reports/{report.RecordId}_{report.FormName}.pdf");
        //        using Stream inputStream = System.IO.File.OpenRead(this._reportDirectory + $"{report.RecordId}_{report.FormName}.pdf");
        //        IAsset asset = pdfServices.Upload(inputStream, PDFServicesMediaType.PDF.GetMIMETypeValue());

        //        // Create parameters for the job
        //        ExportPDFParams exportPDFParams = ExportPDFParams.ExportPDFParamsBuilder(ExportPDFTargetFormat.XLSX)
        //            .Build();

        //        // Creates a new job instance
        //        ExportPDFJob exportPDFJob = new ExportPDFJob(asset, exportPDFParams);

        //        // Submits the job and gets the job result
        //        String location = await Task.Run(() => pdfServices.Submit(exportPDFJob));
        //        PDFServicesResponse<ExportPDFResult> pdfServicesResponse =
        //            await Task.Run(() => pdfServices.GetJobResult<ExportPDFResult>(location, typeof(ExportPDFResult)));

        //        // Get content from the resulting asset(s)
        //        IAsset resultAsset = pdfServicesResponse.Result.Asset;
        //        StreamAsset streamAsset = await Task.Run(() => pdfServices.GetContent(resultAsset));

        //        // Creating output streams and copying stream asset's content to it
        //        //Stream outputStream = System.IO.File.OpenWrite(Directory.GetCurrentDirectory() + $"/Reports/{report.RecordId}_{report.FormName}.xlsx");
        //        //await streamAsset.Stream.CopyToAsync(outputStream);
        //        //outputStream.Close();

        //        //return Ok("PDF successfully converted to Word document.");

        //        Stream outputStream = new MemoryStream();
        //        await streamAsset.Stream.CopyToAsync(outputStream);
        //        outputStream.Position = 0;

        //        return File(outputStream, "application/msexcel", $"{report.RecordId}_{report.FormName}.xlsx");
        //    }
        //    catch (ServiceUsageException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "Service usage exception occurred.");
        //    }
        //    catch (ServiceApiException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "Service API exception occurred.");
        //    }
        //    catch (SDKException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "SDK exception occurred.");
        //    }
        //    catch (IOException ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "IO exception occurred.");
        //    }
        //    catch (Exception ex)
        //    {
        //        log.Error("Exception encountered while executing operation", ex);
        //        return StatusCode(500, "An unexpected error occurred.");
        //    }
        //}



        //[HttpPost("Generate-Excel")]
        //public async Task<IActionResult> ConvertPdfToExcel(Report report)
        //{
        //    report.FormName = "User Registration";
        //    report.RecordId = "CCE87AA9-98F0-420E-917D-340BE010BDB4";
        //    if (string.IsNullOrWhiteSpace(report.FormName) || string.IsNullOrWhiteSpace(report.RecordId))
        //    {
        //        return BadRequest("FormName and RecordId are required.");
        //    }

        //    byte[] pdf = await _pdfGenerationService.GeneratePdfAsync(report.FormName, report.RecordId);
        //    string filename = "sample_PDF_report.pdf";

        //    if (pdf == null || pdf.Length == 0)
        //    {
        //        return BadRequest("Failed to generate PDF.");
        //    }

        //    string excelFileName = Path.GetFileNameWithoutExtension(filename) + ".xlsx";

        //    using (MemoryStream pdfStream = new MemoryStream(pdf))
        //    using (MemoryStream excelStream = new MemoryStream())
        //    {
        //        using (var pdfDocument = new PdfDocument(new PdfReader(pdfStream)))
        //        {
        //            StringBuilder pdfTextBuilder = new StringBuilder();

        //            for (int page = 1; page <= pdfDocument.GetNumberOfPages(); page++)
        //            {
        //                var pageContent = PdfTextExtractor.GetTextFromPage(pdfDocument.GetPage(page));
        //                pdfTextBuilder.AppendLine(pageContent);
        //            }

        //            string pdfText = pdfTextBuilder.ToString();

        //            // Split the text into lines
        //            string[] lines = pdfText.Split('\n');

        //            // Define a regular expression for splitting into columns
        //            Regex columnRegex = new Regex(@"\s{2,}"); // Matches two or more spaces

        //            ExcelPackage.LicenseContext = LicenseContext.NonCommercial;
        //            using (ExcelPackage package = new ExcelPackage())
        //            {
        //                // Create a worksheet
        //                var worksheet = package.Workbook.Worksheets.Add("Extracted Data");

        //                // Add a header row
        //                worksheet.Cells[1, 1].Value = "Column 1";
        //                worksheet.Cells[1, 2].Value = "Column 2";
        //                worksheet.Cells[1, 3].Value = "Column 3";
        //                worksheet.Cells[1, 4].Value = "Column 4";

        //                // Style the header row
        //                using (var range = worksheet.Cells[1, 1, 1, 4]) // Adjust range based on column count
        //                {
        //                    range.Style.Font.Bold = true;
        //                    range.Style.Font.Size = 12;
        //                    range.Style.Font.Color.SetColor(System.Drawing.Color.Black);
        //                    range.Style.Fill.PatternType = ExcelFillStyle.Solid;
        //                    range.Style.Fill.BackgroundColor.SetColor(System.Drawing.Color.DodgerBlue);
        //                    range.Style.HorizontalAlignment = ExcelHorizontalAlignment.Center;
        //                    range.Style.VerticalAlignment = ExcelVerticalAlignment.Center;
        //                }

        //                int row = 2; // Start after the header row

        //                foreach (var line in lines)
        //                {
        //                    if (!string.IsNullOrWhiteSpace(line))
        //                    {
        //                        var columns = columnRegex.Split(line.Trim());

        //                        for (int col = 0; col < columns.Length; col++)
        //                        {
        //                            worksheet.Cells[row, col + 1].Value = columns[col];
        //                        }
        //                        row++;
        //                    }
        //                }

        //                // Auto-fit columns
        //                worksheet.Cells[worksheet.Dimension.Address].AutoFitColumns();

        //                // Add borders to all cells
        //                using (var range = worksheet.Cells[1, 1, row - 1, 4]) // Adjust range based on column count
        //                {
        //                    range.Style.Border.Top.Style = ExcelBorderStyle.Thin;
        //                    range.Style.Border.Left.Style = ExcelBorderStyle.Thin;
        //                    range.Style.Border.Right.Style = ExcelBorderStyle.Thin;
        //                    range.Style.Border.Bottom.Style = ExcelBorderStyle.Thin;
        //                }

        //                // Save the Excel package to the memory stream
        //                package.SaveAs(excelStream);
        //            }
        //        }

        //        excelStream.Seek(0, SeekOrigin.Begin);

        //        return File(excelStream.ToArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", excelFileName);
        //    }
        //}


        //[HttpPost("AutometedPDF")]
        //public IActionResult AutometedPDF(string report)
        //{
        //    string outputFolder = Path.Combine(Directory.GetCurrentDirectory(), "GeneratedPDFs");
        //    Directory.CreateDirectory(outputFolder);

        //    // Generate 5 PDFs
        //    for (int i = 1; i <= 10; i++)
        //    {
        //        string filePath = Path.Combine(outputFolder, $"SampleDocument_{i}.pdf");
        //        CreateSamplePdf(filePath, i); // You should define this method as shown earlier
        //    }

        //    // Generate ZIP file in memory and return it as a stream
        //    var zipStream = ZipHelper.CreateZipStreamFromDirectory(outputFolder);
        //    return File(zipStream, "application/zip", "AllPDFs.zip");
        //}

        //public static void CreateSamplePdf(string filePath, int docNumber)
        //{
        //    var document = Document.Create(container =>
        //    {
        //        container.Page(page =>
        //        {
        //            page.Margin(50);
        //            page.Size(PageSizes.A4);

        //            // HEADER
        //            page.Header().Element(header =>
        //            {
        //                header.Row(row =>
        //                {
        //                   row.RelativeItem().Text($"Sample Report Header #{docNumber}")
        //                      .FontSize(16)
        //                      .Bold()
        //                      .FontColor("#2C3E50"); // Replace with your desired hex code


        //                });
        //            });

        //            // FOOTER
        //            page.Footer().AlignCenter().Text(text =>
        //            {
        //                text.Span("Page ");
        //                text.CurrentPageNumber();
        //                text.Span(" of ");
        //                text.TotalPages();
        //            });

        //            // MAIN CONTENT
        //            page.Content().Element(content =>
        //            {
        //                content.Column(column =>
        //                {
        //                    column.Spacing(15);

        //                    column.Item().Text($"Sample PDF Document #{docNumber}")
        //                                 .FontSize(20)
        //                                 .Bold()
        //                                 .Underline();

        //                    // Placeholder paragraph
        //                    column.Item().Text(Placeholders.Paragraph());

        //                    // Row with 3 images
        //                    column.Item().Row(row =>
        //                    {
        //                        row.Spacing(10);

        //                        row.RelativeItem().Image("https://fastly.picsum.photos/id/294/200/300.jpg?hmac=37ZMLugCxZOqrLbLvaJ_09fT_uPfl3zlMkICmkVxobg", ImageScaling.FitWidth);
        //                        row.RelativeItem().Image("https://fastly.picsum.photos/id/294/200/300.jpg?hmac=37ZMLugCxZOqrLbLvaJ_09fT_uPfl3zlMkICmkVxobg", ImageScaling.FitWidth);
        //                        row.RelativeItem().Image("https://fastly.picsum.photos/id/294/200/300.jpg?hmac=37ZMLugCxZOqrLbLvaJ_09fT_uPfl3zlMkICmkVxobg", ImageScaling.FitWidth);
        //                    });

        //                    // Another placeholder paragraph
        //                    column.Item().Text(Placeholders.Paragraph());
        //                });
        //            });
        //        });
        //    });

        //    document.GeneratePdf(filePath);
        //}


    }

    //public static class ZipHelper
    //{
    //    public static Stream CreateZipStreamFromDirectory(string folderPath)
    //    {
    //        var memoryStream = new MemoryStream();

    //        using (var archive = new ZipArchive(memoryStream, ZipArchiveMode.Create, leaveOpen: true))
    //        {
    //            foreach (var filePath in Directory.GetFiles(folderPath))
    //            {
    //                var entry = archive.CreateEntry(Path.GetFileName(filePath), System.IO.Compression.CompressionLevel.Fastest);
    //                using var fileStream = File.OpenRead(filePath);
    //                using var entryStream = entry.Open();
    //                fileStream.CopyTo(entryStream);
    //            }
    //        }

    //        memoryStream.Position = 0;
    //        return memoryStream;
    //    }
    //}
}
