CREATE PROCEDURE [dbo].[SP_UpdateApplicatinFormFieldData]

     @TableName NVARCHAR(128) ,--= 'Users Form',

	 @JsonInput NVARCHAR(MAX), /*='[

	{"columnName":"ingridView","UpdatedData":"false"}*/	

    --@Action NVARCHAR(MAX) = NULL,

    @RecordId NVARCHAR(MAX) = NULL,

 --   @JsonData NVARCHAR(MAX) = NULL,

  --  @JsonOutput NVARCHAR(MAX)  OUTPUT -- New output parameter for JSON data



    @OutputMessage NVARCHAR(MAX) OUTPUT

AS

BEGIN
    SET NOCOUNT ON;

	
	-- Handle table name formatting
	SET @TableName = REPLACE(@TableName, ' ', '');

    DECLARE @ColumnName NVARCHAR(MAX);
    DECLARE @UpdatedData NVARCHAR(MAX);

    -- Extract values from JSON
    SELECT 
        @ColumnName 
= JSON_VALUE(@JsonInput, '$.columnName'),
        @UpdatedData = JSON_VALUE(@JsonInput, '$.UpdatedData');

		IF(@ColumnName = 'RegxPattern')
		BEGIN
		    DECLARE @ErrorMessage VARCHAR(MAX) = (SELECT errorMessage from ValidationPatterns WHERE pattern = @U
pdatedData)
		    Update FormFieldsInformation SET ErrorMessage = @ErrorMessage WHERE RecordID =  @RecordId
		END

	PRINT @ColumnName
    PRINT @UpdatedData

    -- Dynamic SQL to handle dynamic column update
    DECLARE @Sql NVARCHAR(MAX);
    SET @Sql =
 'UPDATE '+ QUOTENAME(@TableName) +' SET ' + QUOTENAME(@ColumnName) + ' = ''' + @UpdatedData + ''' WHERE RecordID = ''' + @RecordId + '''' ;
	BEGIN TRY
    EXEC sp_executesql @Sql, N'@UpdatedData NVARCHAR(MAX)', @UpdatedData;

	SET @OutputMessage = 'Succe
ss : Table ' + @TableName + ' data ' + @UpdatedData + ' has been updated successfully.'

   END TRY

	BEGIN CATCH

	  SET @OutputMessage = 'Error :' + ERROR_MESSAGE()

	END CATCH
END

--DECLARE @JsonInput NVARCHAR(MAX) = '{\"columnName\":\"ingridview\",\"UpdatedData\":\"0\"}';
--EXEC [UpdateFieldData] @TableName = 'FormFieldInformation', @RecordId = '65bab17f-2e90-4fee-9b5f-308d04210137', @JsonInput='{"columnName":"Regx
Pattern","UpdatedData":"^[a-zA-Z\\s]+$"}' ,'';

--select * from FormFieldsInformation where RecordID ='65bab17f-2e90-4fee-9b5f-308d04210137'

--select * from FormFieldsInformation where TableName='Users'
--DECLARE  @TableName NVARCHAR(128)  ='FormFieldsIn
formation';
--DECLARE @JsonInput VARCHAR(MAX) ='{"columnName":"ingridview","UpdatedData":"0"}';
--DECLARE @RecordId VARCHAR(MAX) ='C91B9FF3-3DAB-42C7-9FA4-E6A18B3367A7'
--DECLARE @ColumnName VARCHAR(MAX) =null;
--DECLARE @UpdatedData VARCHAR(MAX) =NULL ;

-- SELECT 
--        @ColumnName = JSON_VALUE(@JsonInput, '$.columnName'),
--        @UpdatedData = JSON_VALUE(@JsonInput, '$.UpdatedData');
--PRINT @ColumnName
--PRINT @UpdatedData
--  DECLARE @Sql NVARCHAR(MAX);
--    SET @Sql = 'UPDATE '+ QUOTENAME(@Ta
bleName) +' SET ' + QUOTENAME(@ColumnName) + ' = ''' + @UpdatedData + ''' WHERE RecordID = ''' + @RecordId + '''' ;
--print @sql

--select * from FormFieldsInformation where tableName='Users'
--UPDATE [FormFieldsInformation] SET [ingridview] = '0' WHERE R
ecordID = 'C91B9FF3-3DAB-42C7-9FA4-E6A18B3367A7'
GO

