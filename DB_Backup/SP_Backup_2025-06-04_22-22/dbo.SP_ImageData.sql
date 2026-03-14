CREATE PROCEDURE [dbo].[SP_ImageData]

	@Method NVARCHAR(MAX),

    @ClientName NVARCHAR(MAX) = NULL,

    @ClientCode NVARCHAR(MAX) = NULL,

    @FormName NVARCHAR(MAX) = NULL,

    @FormCode NVARCHAR(MAX) = NULL,

    @UploadType NVARCHAR(MAX) = NULL,

    @RecordIdForTableJoin NVARCHAR(MAX) = NULL,

    @RecordId NVARCHAR(MAX) = NULL,

    @AzureFileName NVARCHAR(MAX) = NULL,

    @OriginalFileName NVARCHAR(MAX) = NULL,

    @FolderPath NVARCHAR(MAX) = NULL,

    @ContentType NVARCHAR(MAX) = NULL,

    @FileExtenssion NVARCHAR(MAX) = NULL,

    @FileSize BIGINT = NULL,

    @UploadedBy NVARCHAR(MAX) = NULL,

	@FileUploadColumnName NVARCHAR(MAX) = NULL,

	@OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



		IF @Method = 'SELECT'
		BEGIN
		    SELECT * FROM ImagesData WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordId --and FileUploadColumnName = @FileUploadColumnName;
		    SET @OutputMessage = 'Fetch operation completed';
		END

		IF @Method 
= 'GETBYRECORDIDWITHCOLUMN'
		BEGIN
		    SELECT * FROM ImagesData WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordId and FileUploadColumnName = @FileUploadColumnName;
		    SET @OutputMessage = 'Fetch operation completed';
		END

		IF @Metho
d = 'GETLISTOFALLDOCUMENTS'
		BEGIN
		    SELECT * FROM ImagesData WHERE FormCode = @FormCode --AND RecordIdForTableJoin = @RecordId --and FileUploadColumnName = @FileUploadColumnName;
		    SET @OutputMessage = 'Fetch operation completed';
		END
	

     

	    If(@Method ='UploadStart')

		BEGIN

					SET @ClientName = (Select OrgnazationName from Client where Email = @UploadedBy);



				    SET @ClientCode =  (Select ClientCode from FormCSS where FormCode = @FormCode);



					SET @FormName =  (Select ClientFormName from FormCSS where FormCode = @FormCode);

				     

				    SET @FormCode =  (Select FormCode from FormCSS where FormCode = @FormCode);



				 INSERT INTO ImagesData (  ClientName,   ClientCode,     FormName,       FormCode,        UploadType,        RecordIdForTableJoin,        RecordId,        AzureFileName,

				     OriginalFileName,        FolderPath,        ContentType,        FileExtenssion,        FileSize,        UploadStartTime,        UploadEndTime,        UploadDurationInSeconds,        UploadedBy,

				     UploadedDate,        IsActive,     FileUploadColumnName ) 

				 VALUES (

				     @ClientName,

				     @ClientCode,

				     @FormName,

				     @FormCode,

				     @UploadType,

				     Upper(@RecordIdForTableJoin),

				     Upper(@RecordId),

				     @AzureFileName,

				     @OriginalFileName,

				     @FolderPath,

				     @ContentType,

				     @FileExtenssion,

				     @FileSize,

				     GETUTCDATE(),

				     NULL,

				     NULL,

				     @UploadedBy,

				     GETUTCDATE(), -- Automatically insert current UTC time

				     1, -- Default active status

					 @FileUploadColumnName



				 );



				 -- Return the newly inserted ID

				SET @OutputMessage = ( SELECT SCOPE_IDENTITY() AS InsertedId);

		END



		

	    If(@Method ='UploadEnd')

		BEGIN



			  DECLARE @GetStartDateTime DateTime = (SELECT UploadStartTime FROM ImagesData WHERE Id = @RecordId);



			  DECLARE @CurrentDateTime DateTime = GETUTCDATE();



			  DECLARE @UploadDuration BIGINT = CAST(DATEDIFF(SECOND, @GetStartDateTime, @CurrentDateTime) AS bigint) ;



		      Update ImagesData SET UploadEndTime = GETUTCDATE(), UploadDurationInSeconds = @UploadDuration WHERE Id = cast(@RecordId as BIGINT)



			 -- SET @OutputMessage = ( SELECT SCOPE_IDENTITY() AS InsertedId);

			 -- SET @OutputMessage = 'RecordId: ' + @InsertedRecordId + ', Id: ' + CAST(@InsertedId AS NVARCHAR(MAX));



			  SET @OutputMessage = (SELECT RecordId FROM ImagesData WHERE  Id = @RecordId); --'File details updated successfully';

		   

		END



		IF @Method = 'DELETE'
		BEGIN
		   -- UPDATE ImagesData  SET IsActive = 0   WHERE RecordId = @RecordId;

		   DECLARE @DeletedFileName VARCHAR(MAX) =  (SELECT AzureFileName FROM ImagesData  WHERE FormCode = @FormCode AND RecordId = @RecordId) ;

		   DE
LETE FROM ImagesData  WHERE FormCode = @FormCode AND RecordId = @RecordId ;

		   -- Prepare JSON output

			SET @OutputMessage = (

			    SELECT 

			        'File deleted successfully' AS message,

			        @DeletedFileName AS deletedFileName

			    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER

			);

		END



		IF @Method = 'REPORT'
		BEGIN
		    SELECT Id , CONCAT(FolderPath,AzureFileName) as ImagePath FROM ImagesData WHERE  FormCode = @FormCode AND RecordIdForTableJoin = @RecordId;
		    SET @OutputMessage = 'Fetch operation completed';
		END

		

		IF @Meth
od = 'DownloadFile'
		BEGIN
		    DECLARE @DownloadFileName VARCHAR(MAX) = (SELECT AzureFileName as DownloadFileName FROM ImagesData WHERE FormCode = @FormCode AND RecordId = @RecordId);
			IF @DownloadFileName IS NOT NULL
			BEGIN
		    SET @OutputMessag
e = @DownloadFileName;
			END
		END


		

END;







GO

