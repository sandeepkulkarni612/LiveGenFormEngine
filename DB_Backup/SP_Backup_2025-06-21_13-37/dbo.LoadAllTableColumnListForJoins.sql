
CREATE PROCEDURE [dbo].[LoadAllTableColumnListForJoins]
 --   @FieldName NVARCHAR(MAX),
  ---  @TableName NVARCHAR(MAX)
   -- @DropdownData NVARCHAR(MAX) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

	--IF CHARINDEX(' ', @TableName) > 0
 --       BEGIN
 --       
    -- Replace spaces with empty string and concatenate with 'FormData'
 --           SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
 --       END
 --       ELSE
 --       BEGIN
 --           -- Just concatenate with 'FormData' if no space is 
found
 --           SET @TableName = CONCAT('', @TableName);
 --       END

    --DECLARE @GetAttachedTableName NVARCHAR(MAX) = null;
    --DECLARE @GetAttachedColumnName NVARCHAR(MAX) = null;

    -- Get the attached table name and column name from FormF
ieldsInformation
  --  SELECT
  --      @GetAttachedTableName = AttachedTable,     
		--@GetAttachedColumnName = Field5
  --  FROM FormFieldsInformation
  --  WHERE TableName = @TableName
  --    AND FieldName = @FieldName;

	  select   concat(TABLE_NAME,
'.',COLUMN_NAME) As DataValue,   
	        concat(TABLE_NAME,'.',COLUMN_NAME) As DataText  

	   from INFORMATION_SCHEMA.COLUMNS where TABLE_NAME not in 
	   ('Client','ClientForms','DataType','EmailJobs','example_table','FormControls','FormCSS','FormFieldsInformation','FormGridTableInfo','ImagesData','LoginUsingEmailOTP','UserRegistration','Vali
dationPatterns')
	   and COLUMN_NAME not in ('ID','RecordId')

    -- Check if both values are obtained
    --IF @GetAttachedTableName IS NULL OR @GetAttachedColumnName IS NULL
    --BEGIN
    --    SET @DropdownData = 'Error: AttachedTable or Field5 not 
found.'
    --    RETURN;
    --END

    -- Construct the dynamic SQL query
   -- DECLARE @SQL NVARCHAR(MAX);
    --SET @SQL = N'SELECT @DropdownDataOUT = STRING_AGG(' + QUOTENAME(@GetAttachedColumnName) + ', '','') FROM ' + QUOTENAME(@GetAttachedTableNam
e);
--	SET @SQL = 'SELECT ID As DataValue,' + QUOTENAME(@GetAttachedColumnName) + ' As DataText FROM ' + QUOTENAME(@GetAttachedTableName);

    -- Execute the dynamic SQL and get the result
--    EXEC sp_executesql @SQL --, N'@DropdownDataOUT NVARCHAR(MAX
) OUTPUT', @DropdownDataOUT = @DropdownData OUTPUT;

END

GO

