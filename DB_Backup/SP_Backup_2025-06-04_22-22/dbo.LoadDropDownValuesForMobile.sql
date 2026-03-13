
CREATE PROCEDURE [dbo].[LoadDropDownValuesForMobile]
    @FieldName NVARCHAR(MAX),
    @TableName NVARCHAR(MAX)
   -- @DropdownData NVARCHAR(MAX) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
	
	---- Handle table name formatting
	--SET @TableName = REPLACE(@TableN
ame, ' ', '');

	--IF CHARINDEX(' ', @TableName) > 0
 --       BEGIN
 --           -- Replace spaces with empty string and concatenate with 'FormData'
 --           SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
 --       END
 --       ELSE
 -
-       BEGIN
 --           -- Just concatenate with 'FormData' if no space is found
 --           SET @TableName = CONCAT('', @TableName);
 --       END

	SET @TableName = (Select FormName from FormCSS where ClientFormName= @TableName);

    DECLARE @Get
AttachedTableName NVARCHAR(MAX) = null;
    DECLARE @GetAttachedColumnName NVARCHAR(MAX) = null;

    -- Get the attached table name and column name from FormFieldsInformation
  --  SELECT
  --      @GetAttachedTableName = AttachedTable,     
		--@GetAtta
chedColumnName = Field5
  --  FROM FormFieldsInformation
  --  WHERE TableName = @TableName
  --    AND FieldName = @FieldName;
    --@GetAttachedTableName = AttachedTable,    
 --     DECLARE @GetDropDownValue VARCHAR(MAX)= (SELECT LoadDataInDropdown FRO
M FormFieldsInformation   WHERE TableName = @TableName  AND FieldName = @FieldName);

	--SET @GetDropDownValue = LTRIM(@GetDropDownValue);

	--SET @GetAttachedTableName = LEFT(@GetDropDownValue, CHARINDEX('.', @GetDropDownValue) - 1);
	--SET @GetAttachedColumnName = SUBSTRING(@GetDropDownValue, CHARINDEX('.', @GetDropDownValue) + 1, LEN(@GetDropDownValue) - CHARINDEX('.', @GetDropDownValue));


  
    -- Check if both values are obtained
    --IF @GetAttachedTableName IS NULL OR @GetAttachedColumnName IS NULL
    --BEGIN
    --    SET @DropdownData = 'Error: AttachedTable or Field5 not found.'
    --    RETURN;
    --END

    -- Construct the dy
namic SQL query
    DECLARE @SQL NVARCHAR(MAX);
    --SET @SQL = N'SELECT @DropdownDataOUT = STRING_AGG(' + QUOTENAME(@GetAttachedColumnName) + ', '','') FROM ' + QUOTENAME(@GetAttachedTableName);
	SET @SQL = 'SELECT ID As DataValue, ' + QUOTENAME(@FieldN
ame) + ' As DataText, RecordId as RecordId FROM ' + QUOTENAME(@TableName);

    -- Execute the dynamic SQL and get the result
    EXEC sp_executesql @SQL --, N'@DropdownDataOUT NVARCHAR(MAX) OUTPUT', @DropdownDataOUT = @DropdownData OUTPUT;

END


--EXEC 
[dbo].[LoadDropDownValues]   'ProductOwner',    'product'




GO

