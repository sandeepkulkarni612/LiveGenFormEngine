
CREATE PROCEDURE [dbo].[LoadDropDownSingleColumnValues]
    @FieldName NVARCHAR(MAX),
    @TableName NVARCHAR(MAX)
   -- @DropdownData NVARCHAR(MAX) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
	
	-- Handle table name formatting
	SET @TableName = REPLACE(@TableNa
me, ' ', '');

	IF CHARINDEX(' ', @TableName) > 0
        BEGIN
            -- Replace spaces with empty string and concatenate with 'FormData'
            SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
        END
        ELSE
        BEGIN
 
           -- Just concatenate with 'FormData' if no space is found
            SET @TableName = CONCAT('', @TableName);
        END

    --DECLARE @GetAttachedTableName NVARCHAR(MAX) = null;
    DECLARE @GetAttachedColumnName NVARCHAR(MAX) = null;

    -
- Get the attached table name and column name from FormFieldsInformation
  --  SELECT 
  --      --@GetAttachedTableName = AttachedTable,     
		--@GetAttachedColumnName = Field7
  --  FROM FormFieldsInformation
  --  WHERE TableName = @TableName
  --    
AND FieldName = @FieldName;

    -- Check if both values are obtained
    --IF @GetAttachedTableName IS NULL OR @GetAttachedColumnName IS NULL
    --BEGIN
    --    SET @DropdownData = 'Error: AttachedTable or Field5 not found.'
    --    RETURN;
    --EN
D

    -- Construct the dynamic SQL query
    DECLARE @SQL NVARCHAR(MAX);
    --SET @SQL = N'SELECT @DropdownDataOUT = STRING_AGG(' + QUOTENAME(@GetAttachedColumnName) + ', '','') FROM ' + QUOTENAME(@GetAttachedTableName);
	SET @SQL = 'Select Field7 from 
FormFieldsInformation where TableName='+ @TableName + ' and FieldName=' + @FieldName + ' and AttachedColumn is null and AttachedTable is null' ;

    -- Execute the dynamic SQL and get the result
    EXEC sp_executesql @SQL --, N'@DropdownDataOUT NVARCHAR
(MAX) OUTPUT', @DropdownDataOUT = @DropdownData OUTPUT;

END



GO

