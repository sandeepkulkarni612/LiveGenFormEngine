CREATE PROCEDURE [dbo].[SP_ImageData_2]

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

	-- Repetors

	@FileUploadControlName NVARCHAR(MAX) = NULL,

	@TextCommentControlName NVARCHAR(MAX) = NULL,

	@TextCommentData NVARCHAR(MAX) = NULL,

	@OutputMessage NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;



	      DECLARE @ResultId INT = NULL;

		  DECLARE @ResultGuid UNIQUEIDENTIFIER = NULL;

		  DECLARE @ResultStatus NVARCHAR(50) = NULL;

		  DECLARE @ResultMessage NVARCHAR(MAX) = NULL;



		IF @Method = 'SELECT'
		BEGIN

		     SELECT * FROM ImagesData WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordId --and FileUploadColumnName = @FileUploadColumnName;

			 SET @ResultStatus = 'FAILURE';

			 SET @ResultMessage = 'Fetch operation completed';

			 SET @ResultId = NULL;

			 SET @ResultGuid = NULL;
		    
		END

		IF @Method = 'GETBYRECORDIDWITHCOLUMN'
		BEGIN
		    SELECT * FROM ImagesData WHERE FormCode = @FormCode AND RecordIdForTableJoin = @RecordId and FileUploadColumnName = @FileUploadColumnName;
		    SET @OutputMe
ssage = 'Fetch operation completed';
		END

		IF @Method = 'GETLISTOFALLDOCUMENTS'
		BEGIN
		    SELECT * FROM ImagesData WHERE FormCode = @FormCode --AND RecordIdForTableJoin = @RecordId --and FileUploadColumnName = @FileUploadColumnName;
		    SET @Outp
utMessage = 'Fetch operation completed';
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


		If(@Method ='RepeterUploadFile')

		BEGIN

					SET @ClientName = (Select OrgnazationName from Client where Email = @UploadedBy);



				    SET @ClientCode =  (Select ClientCode from FormCSS where FormCode = @FormCode);



					SET @FormName =  (Select ClientFormName from FormCSS where FormCode = @FormCode);

				     

				    SET @FormCode =  (Select FormCode from FormCSS where FormCode = @FormCode);



				 INSERT INTO RepeterImageData (

						     ClientName,

						     ClientCode,

						     FormName,

						     FormCode,

						     UploadType,

						     RecordIdForTableJoin,

						     RecordId,

						     FolderPath,

						     AzureFileName,

						     ContentType,

						     FileExtenssion,

						     FileSize,

						     UploadedBy,

						     IsActive,

							 ParentUploadControlName,

						     FileUploadControlName,

						     OriginalFileName,

						     TextCommentControlName,

						     TextCommentData,

						     CustomeField1,

						     CustomeField2,

						     CustomeField3,

						     CustomeField4,

						     CustomeField5

						 )

						 VALUES (

						     @ClientName,

						     @ClientCode,

						     @FormName,

				             @FormCode,

				             @UploadType,

						     Upper(@RecordIdForTableJoin),

						     Upper(NEWID()),                  -- Unique identifier

						     @FolderPath ,

						     @AzureFileName,

						     @ContentType,

						     @FileExtenssion,

				             @FileSize,                 -- File size in bytes (e.g., 200 KB)

						     @UploadedBy,

						     1,

							 @FileUploadColumnName, -- IsActive = TRUE   Parent Form Column Name 

						     @FileUploadControlName, -- Repeter form control Name

						     @OriginalFileName,

						     @TextCommentControlName,

						     @TextCommentData,

						     NULL,

						     NULL,

						     NULL,

						     NULL,

						     NULL

						 );





				 -- Return the newly inserted ID

				SET @OutputMessage = ( SELECT SCOPE_IDENTITY() AS InsertedId);

		END


		 If(@Method ='RepeterUploadEnd')

		BEGIN



			  DECLARE @GetStartDateTime2 DateTime = (SELECT UploadStartTime FROM RepeterImageData WHERE Id = cast(@RecordId as BIGINT));



			  DECLARE @CurrentDateTime2 DateTime = GETUTCDATE();



			  DECLARE @UploadDuration2 BIGINT = CAST(DATEDIFF(SECOND, @GetStartDateTime2, @CurrentDateTime2) AS bigint) ;



		      Update RepeterImageData SET UploadEndTime = GETUTCDATE(), UploadDurationInSeconds = @UploadDuration2 WHERE Id = cast(@RecordId as BIGINT)



			 -- SET @OutputMessage = ( SELECT SCOPE_IDENTITY() AS InsertedId);  

			 -- SET @OutputMessage = 'RecordId: ' + @InsertedRecordId + ', Id: ' + CAST(@InsertedId AS NVARCHAR(MAX));



			  SET @OutputMessage = (SELECT RecordId FROM RepeterImageData WHERE  Id = @RecordId); --'File details updated successfully';

		   

		END

		If(@Method ='InsertOrUpdateRepeterFormData')

		BEGIN

					SET @ClientName = (Select OrgnazationName from Client where Email = @UploadedBy);



				    SET @ClientCode =  (Select ClientCode from FormCSS where FormCode = @FormCode);



					SET @FormName =  (Select ClientFormName from FormCSS where FormCode = @FormCode);

				     

				   -- SET @FormCode =  (Select FormCode from FormCSS where FormCode = @FormCode);



				 INSERT INTO RepeterImageData (

						     ClientName,

						     ClientCode,

						     FormName,

						     FormCode,

						     UploadType,

						     RecordIdForTableJoin,

						     RecordId,

						     FolderPath,

						     AzureFileName,

						     ContentType,

						     FileExtenssion,

						     FileSize,

						     UploadedBy,

						     IsActive,

							 ParentUploadControlName,

						     FileUploadControlName,

						     OriginalFileName,

						     TextCommentControlName,

						     TextCommentData,

						     CustomeField1,

						     CustomeField2,

						     CustomeField3,

						     CustomeField4,

						     CustomeField5

						 )

						 VALUES (

						     @ClientName,

						     @ClientCode,

						     @FormName,

				             @FormCode,

				             @UploadType,

						     Upper(@RecordIdForTableJoin),

						     Upper(NEWID()),                  -- Unique identifier

						     NULL,--@FolderPath ,

						     NULL,--@AzureFileName,

						     NULL,--@ContentType,

						     NULL,--@FileExtenssion,

				             NULL,--@FileSize,                 -- File size in bytes (e.g., 200 KB)

						     @UploadedBy,

						     1,

							 @FileUploadColumnName, -- IsActive = TRUE   Parent Form Column Name 

						     @FileUploadControlName, -- Repeter form control Name

						     @OriginalFileName,

						     @TextCommentControlName,

						     @TextCommentData,

						     NULL,

						     NULL,

						     NULL,

						     NULL,

						     NULL

						 );



				 SET @RecordId  = ( SELECT SCOPE_IDENTITY() AS InsertedId);



				 SET @OutputMessage = (SELECT RecordId FROM RepeterImageData WHERE  Id = @RecordId ); --'File details updated successfully';



				 EXEC [dbo].[SP_DataProcessResult] @RecordId, @OutputMessage , @ResultStatus = 'SUCCESS',  @ResultMessage = 'Operation performed successfully'; RETURN;



		END


		   -- === Final consistent return for UI/Web ===

		   SELECT 

		   @ResultId AS ResultId,

		   CONVERT(NVARCHAR(50), @ResultGuid) AS ResultGuid,

		   @ResultStatus AS ResultStatus,

		   @ResultMessage AS ResultMessage;
		

END;







GO

