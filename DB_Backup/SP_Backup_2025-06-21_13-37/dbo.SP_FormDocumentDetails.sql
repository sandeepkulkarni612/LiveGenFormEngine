

CREATE PROCEDURE [dbo].[SP_FormDocumentDetails]

    @Method NVARCHAR(MAX),

    @ClientName NVARCHAR(MAX) = NULL,

    @ClientCode NVARCHAR(MAX) = NULL,

    @FormName NVARCHAR(MAX) = NULL,

    @FormCode NVARCHAR(MAX) = NULL,

    @UploadType NVARCHAR(MAX) = NULL,

    @RecordIdForTableJoin NVARCHAR(MAX) = NULL,

    @RecordGuid NVARCHAR(MAX) = NULL,

    @AzureFileName NVARCHAR(MAX) = NULL,

    @OrignalFileName NVARCHAR(MAX) = NULL,

    @FolderPath NVARCHAR(MAX) = NULL,

    @ContentType NVARCHAR(MAX) = NULL,

    @FileExtenssion NVARCHAR(MAX) = NULL,

    @FileSize BIGINT = NULL,

    @UploadedBy NVARCHAR(MAX) = NULL,

    @FileUploadColumnName NVARCHAR(MAX) = NULL,

    @FileUploadControlName NVARCHAR(MAX) = NULL,

    @TextCommentControlName NVARCHAR(MAX) = NULL,

    @TextCommentData NVARCHAR(MAX) = NULL

   -- @OutputMessage NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;



    DECLARE @ReturnId INT = NULL;

    DECLARE @ReturnGuid UNIQUEIDENTIFIER = NULL;

    DECLARE @ReturnStatus NVARCHAR(50) = NULL;

    DECLARE @ReturnMessage NVARCHAR(MAX) = NULL;

    DECLARE @ReturnJson NVARCHAR(MAX) = NULL;



    DECLARE @CheckRecordExists NVARCHAR(MAX) = NULL;





    

    IF @Method = 'GetListOfAllDocumentsUsingFormCode'

    BEGIN

        SET @CheckRecordExists = (SELECT TOP 1 RecordId FROM FormDocumentDetails WHERE FormCode = @FormCode);

        IF @CheckRecordExists IS NOT NULL

        BEGIN

            SELECT * FROM FormDocumentDetails WHERE FormCode = @FormCode;

            SET @ReturnStatus = 'SUCCESS';

            SET @ReturnMessage = 'Fetch operation completed';

        END

        ELSE

        BEGIN

            SET @ReturnStatus = 'FAILURE';

            SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

        END

    END

    

    -- SELECT

    ELSE IF @Method = 'GetListOfAllDocumentsByContainerGuid'

    BEGIN

        SET @CheckRecordExists = (SELECT TOP 1 RecordId FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin);

        IF @CheckRecordExists IS NOT NULL

        BEGIN

            SELECT * FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin;

            SET @ReturnStatus = 'SUCCESS';

            SET @ReturnMessage = 'Fetch operation completed';

        END

        ELSE

        BEGIN

            SET @ReturnStatus = 'FAILURE';

            SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

        END

    END



    -- SELECT with FileUploadColumnName

    ELSE IF @Method = 'GetListOfAllDocumentsByContainerGuidWithColumnName'

    BEGIN

        SET @CheckRecordExists = (SELECT TOP 1 RecordId FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin AND FileUploadColumnName = @FileUploadColumnName);

        IF @CheckRecordExists IS NOT NULL

        BEGIN

            SELECT * FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin AND FileUploadColumnName = @FileUploadColumnName;

            SET @ReturnStatus = 'SUCCESS';

            SET @ReturnMessage = 'Fetch operation completed';

        END

        ELSE

        BEGIN

            SET @ReturnStatus = 'FAILURE';

            SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

        END

    END



    -- UploadStart

    ELSE IF @Method = 'UploadStart'

    BEGIN

        SET @ClientName = (SELECT TOP 1 OrgnazationName FROM Client WHERE Email = @UploadedBy);

        SET @ClientCode = (SELECT TOP 1 ClientCode FROM FormCSS WHERE FormCode = @FormCode);

        SET @FormName = (SELECT TOP 1 ClientFormName FROM FormCSS WHERE FormCode = @FormCode);



        INSERT INTO FormDocumentDetails

        (

            ClientName, ClientCode, FormName, FormCode, CreatedBy, RecordIdForTableJoin, FileUploadColumnName,

            FolderPath, AzureFileName, OrignalFileName,

            ContentType, FileExtenssion, FileSize, UploadType, UploadStartTime,

            UploadEndTime, UploadDurationInSeconds, UploadedBy, UploadedDate,

            Provision1, Provision2, Provision3, Provision4, Provision5,

            Provision6, Provision7, Provision8, Provision9, Provision10,

            ProvisionDate1, ProvisionDate2, ProvisionDate3, ProvisionDate4, ProvisionDate5,

            ProvisionFlag1, ProvisionFlag2, ProvisionFlag3, ProvisionFlag4, ProvisionFlag5,

            ProvisionFlag6, ProvisionFlag7, ProvisionFlag8, ProvisionFlag9, ProvisionFlag10,

            ProvisionNumber1, ProvisionNumber2, ProvisionNumber3, ProvisionNumber4, ProvisionNumber5,

            ProvisionDecimal1, ProvisionDecimal2, ProvisionDecimal3, ProvisionDecimal4, ProvisionDecimal5,

            ProvisionGuid1, ProvisionGuid2, ProvisionGuid3, ProvisionGuid4, ProvisionGuid5

        )

        VALUES

        (

            @ClientName, @ClientCode, @FormName, @FormCode, @UploadedBy, @RecordIdForTableJoin, @FileUploadColumnName,

            @FolderPath, @AzureFileName, @OrignalFileName,

            @ContentType, @FileExtenssion, @FileSize, @UploadType, GETUTCDATE(),

            NULL, NULL, @UploadedBy, GETUTCDATE(),

            NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,

            NULL, NULL, NULL, NULL, NULL,

            NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,

            NULL, NULL, NULL, NULL, NULL,

            NULL, NULL, NULL, NULL, NULL,

            NULL, NULL, NULL, NULL, NULL

        );



        DECLARE @GetNewRecordInsertedId BIGINT= SCOPE_IDENTITY();

        IF @GetNewRecordInsertedId IS NOT NULL

        BEGIN

            SET @ReturnId = @GetNewRecordInsertedId;

            SET @ReturnGuid = (SELECT RecordGuid FROM FormDocumentDetails WHERE RecordId = CAST(@GetNewRecordInsertedId AS BIGINT));

            SET @ReturnStatus = 'SUCCESS';

            SET @ReturnMessage = 'Upload started successfully';

        END

        ELSE

        BEGIN

            SET @ReturnStatus = 'FAILURE';

            SET @ReturnMessage = 'Failed to start upload';

        END

    END



    -- UploadEnd

    ELSE IF @Method = 'UploadEnd'

    BEGIN

        DECLARE @GetStartDateTime DATETIME;

        DECLARE @CurrentDateTime DATETIME;

        DECLARE @UploadDuration BIGINT;



        SET @GetStartDateTime = (SELECT UploadStartTime FROM FormDocumentDetails WHERE RecordGuid = @RecordGuid);

        SET @CurrentDateTime = GETUTCDATE();

        SET @UploadDuration = DATEDIFF(SECOND, @GetStartDateTime, @CurrentDateTime);



        UPDATE FormDocumentDetails

        SET UploadEndTime = @CurrentDateTime,

            UploadDurationInSeconds = @UploadDuration

        WHERE RecordGuid = @RecordGuid;



        SET @ReturnGuid = @RecordGuid;

        SET @ReturnId = (SELECT RecordId FROM FormDocumentDetails WHERE RecordGuid = @RecordGuid);

        SET @ReturnStatus = 'SUCCESS';

        SET @ReturnMessage = 'File upload successfully';

        SET @RecordIdForTableJoin  = (SELECT RecordIdForTableJoin FROM FormDocumentDetails WHERE RecordId = CAST(@ReturnId AS BIGINT));

        SET @AzureFileName = (SELECT AzureFileName FROM FormDocumentDetails WHERE RecordId = CAST(@ReturnId AS BIGINT));

        -- Prepare JSON output

        SET @ReturnJson = (

            SELECT 

                @RecordIdForTableJoin AS RecordIdForTableJoin,

                @AzureFileName AS UniqueFileName

             FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

        );

    END



     -- DownloadFile

    ELSE IF @Method = 'DownloadFileUsingRecordGuid'

    BEGIN

        DECLARE @DownloadFileName NVARCHAR(MAX);

        SET @DownloadFileName = (SELECT AzureFileName FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordGuid = @RecordGuid);

        IF @DownloadFileName IS NOT NULL

        BEGIN

            SET @ReturnStatus = 'SUCCESS';

            SET @ReturnMessage = 'Fetch operation completed';

            -- Prepare JSON output

            SET @ReturnJson = (

                SELECT 

                    'File found' AS message,

                    @DownloadFileName AS fileName

                FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

            );

        END

        ELSE

        BEGIN

            SET @ReturnStatus = 'FAILURE';

            SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

        END

    END



    -- DELETE

    ELSE IF @Method = 'DeleteUsingRecordGuid'

    BEGIN

        DECLARE @DeletedFileName NVARCHAR(MAX);

        SET @DeletedFileName = (SELECT AzureFileName FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordGuid = @RecordGuid);

        DELETE FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordGuid = @RecordGuid;



        IF @DeletedFileName IS NOT NULL

        BEGIN

            SET @ReturnStatus = 'SUCCESS';

            SET @ReturnMessage = @DeletedFileName;

            -- Prepare JSON output

			SET @ReturnJson = (

			    SELECT 

			        'File deleted successfully' AS message,

			        @DeletedFileName AS deletedFileName

			    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

			);

        END

        ELSE

        BEGIN

            SET @ReturnStatus = 'FAILURE';

            SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

        END

    END



    ---- REPORT

    --ELSE IF @Method = 'REPORT'

    --BEGIN

    --    SET @CheckRecordExists = (SELECT TOP 1 RecordId FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin AND FileUploadColumnName = @FileUploadColumnName);

    --    SELECT RecordId, CONCAT(FolderPath, AzureFileName) AS ImagePath FROM FormDocumentDetails WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordIdForTableJoin AND FileUploadColumnName = @FileUploadColumnName;

    --    IF @CheckRecordExists IS NOT NULL

    --    BEGIN

    --        SET @ReturnStatus = 'SUCCESS';

    --        SET @ReturnMessage = 'Fetch operation completed';

    --    END

    --    ELSE

    --    BEGIN

    --        SET @ReturnStatus = 'FAILURE';

    --        SET @ReturnMessage = 'No records found for the given FormCode and RecordId';

    --    END

    --END



   



    -- Final consistent return for UI/Web

    SELECT 

        @ReturnId AS ResultId,

        CONVERT(NVARCHAR(50), @ReturnGuid) AS ResultGuid,

        @ReturnStatus AS ResultStatus,

        @ReturnMessage AS ResultMessage,

        @ReturnJson AS ResultJson;

END







GO

