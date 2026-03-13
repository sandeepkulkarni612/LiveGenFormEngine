CREATE PROCEDURE [dbo].[SP_CheckBoxList]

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

	@CheckBoxListColumnName NVARCHAR(MAX) = NULL,

	@SelectedItemList NVARCHAR(MAX) = NULL,

	@OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN

    SET NOCOUNT ON;



		IF (@Method = 'GetSelectedCheckBoxList')
		BEGIN
		    SELECT * FROM CheckBoxListData WHERE FormCode = @FormCode and RecordIdForTableJoin = @RecordId -- and FileUploadColumnName = @FileUploadColumnName;
		    SET @OutputMessage = 'Fetch operation comple
ted';
		END

		IF (@Method = 'GetAllCheckBoxList')
		BEGIN
		           DECLARE @CheckList2 Table(id int Identity(1,1), [RecordIdForTableJoin] VARCHAR(MAX),[columnName] VARCHAR(MAX), LoadDataInDropdown VARCHAR(MAX), selectedItemId VARCHAR(MAX), selectedIt
emText VARCHAR(MAX));

				

					-- Insert values one by one

					INSERT INTO @CheckList2 ([RecordIdForTableJoin],columnName,LoadDataInDropdown,selectedItemId,selectedItemText)

					select Distinct(RecordIdForTableJoin), CheckBoxListColumnName ,ffi.LoadDataInDropdown , chk.selectedItemId, NULL

					from CheckBoxListData chk

					LEFT JOIN FormFieldsInformation ffi ON FieldName = CheckBoxListColumnName where chk.FormCode = @FormCode



					DECLARE @MaxValue2 int  = (SELECT MAX(Id) from @CheckList2)

					DECLARE @Counter2 int = 1;



					WHILE @Counter2 <= @MaxValue2

					BEGIN

					 

					       DECLARE @GetDropDownValue NVARCHAR(MAX) = (SELECT LoadDataInDropdown from @CheckList2 WHERE id= @Counter2)

						 

							-- Create the temp table to match the structure returned by the SP

							IF OBJECT_ID('tempdb..#DropDownData') IS NOT NULL DROP TABLE #DropDownData;

							

							CREATE TABLE #DropDownData (

							    DataValue INT,

							    DataText NVARCHAR(255)

							);

							

							-- Insert the result of the stored procedure into the temp table

							INSERT INTO #DropDownData (DataValue, DataText)

							EXEC [dbo].[SP_GetDropDownTableData] @GetDropDownValue;						



							DECLARE @selectedItemId NVARCHAR(MAX) = (SELECT selectedItemId from @CheckList2 WHERE id= @Counter2)



							DECLARE @ValueText NVARCHAR(MAX) = (SELECT DataText from #DropDownData WHERE DataValue= @selectedItemId)



							Update  @CheckList2 set selectedItemText =  @ValueText WHERE id= @Counter2



					 SET @Counter2 = @Counter2 + 1

					END



					SELECT  RecordIdForTableJoin, columnName,  STRING_AGG(selectedItemText, ', ') AS SelectedItems  FROM @CheckList2 GROUP BY RecordIdForTableJoin, columnName;
		END

     

	    If(@Method ='InsertList')

		BEGIN



					Delete from CheckBoxListData where RecordIdForTableJoin =  @RecordId  and FormCode = @FormCode

				

					SET @ClientName = (Select OrgnazationName from Client where Email = @UploadedBy);



				    SET @ClientCode =  (Select ClientCode from FormCSS where FormCode = @FormCode);

				     

				    SET @FormName =  (Select FormName from FormCSS where FormCode = @FormCode);



					DECLARE @CheckList Table(id int Identity(1,1), [Value] INT);

				

					-- Insert values one by one

					INSERT INTO @CheckList ([Value])

					SELECT value

					FROM STRING_SPLIT(@selectedItemList, ',');



					DECLARE @MaxValue int  = (SELECT MAX(Id) from @CheckList)

					DECLARE @Counter int = 1;



					WHILE @Counter <= @MaxValue

					BEGIN

							INSERT INTO CheckBoxListData (  

							ClientName ,   

							ClientCode ,     

							FormName ,      

							FormCode,       

							UploadType , 

							RecordId ,

							RecordIdForTableJoin ,      

							CheckBoxListColumnName ,

							SelectedItemId,

							UploadedBy , 

							UploadedDate 

							)

							values(

							@ClientName,

							@ClientCode,

							@FormName,

							@FormCode,

							NULL,

							NEWID(),

							@RecordId,

							@CheckBoxListColumnName,

							(SELECT [value] from @CheckList where id = @Counter ),

							@UploadedBy,

							GETUTCDATE()

							)



					 SET @Counter = @Counter + 1

					END



				 -- Return the newly inserted ID

				SET @OutputMessage = ( SELECT SCOPE_IDENTITY() AS InsertedId);

		END



		

	    If(@Method ='GenerateUniqueGuid')

		BEGIN

				DECLARE @GeneratedGuid UNIQUEIDENTIFIER;

				

				-- Generate a new GUID and check if it exists in the table

				WHILE 1 = 1

				BEGIN

				    SET @GeneratedGuid = NEWID();

				

				    IF NOT EXISTS (SELECT 1 FROM CheckBoxListData WHERE RecordIdForTableJoin = @GeneratedGuid)

				    BEGIN

				        BREAK;  -- Exit the loop if GUID is unique

				    END

				END



				-- Now @GeneratedGuid contains a unique GUID not present in the table

				SELECT @GeneratedGuid AS ResultGuid ,

					   'Unique Guid Generated Successfully' AS ResultMessage ;

				

		END



		--IF @Method = 'DELETE'
		--BEGIN
		--   -- UPDATE ImagesData  SET IsActive = 0   WHERE RecordId = @RecordId;
		--   DELETE FROM ImagesData  WHERE RecordId = @RecordId;

		--    SET @OutputMessage = 'File deleted successfully';

		--END



		--IF @Method = 'REPORT'
		--BEGIN
		--    SELECT Id , CONCAT(FolderPath,AzureFileName) as ImagePath FROM ImagesData WHERE RecordIdForTableJoin = @RecordId;
		--    SET @OutputMessage = 'Fetch operation completed';
		--END

		

		--IF @Method = 'Download
File'
		--BEGIN
		--    DECLARE @DownloadFileName VARCHAR(MAX) = (SELECT AzureFileName as DownloadFileName FROM ImagesData WHERE RecordId = @RecordId);
		--	IF @DownloadFileName IS NOT NULL
		--	BEGIN
		--    SET @OutputMessage = @DownloadFileName;
		--	E
ND
		--END
		

END;







GO

