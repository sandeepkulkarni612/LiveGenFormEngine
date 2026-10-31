
CREATE PROCEDURE [dbo].[LoadDropDownValues2]
    @TableName NVARCHAR(MAX) = null,
    @FieldName NVARCHAR(MAX) = null

     

AS
BEGIN

    SET NOCOUNT ON;

	DECLARE @SQL NVARCHAR(MAX);



-- Manually bracket column name if QUOTENAME fails

	SET @SQL = 

	    'SELECT ID AS DataValue, [' + @FieldName + '] AS DataText FROM [' + @TableName + ']';

	

	PRINT @SQL;

	

	EXEC sp_executesql @SQL;



END








   -- @DropdownData NVARCHAR(MAX) OUTPUT

	
	-- Handle table name formatting
	--SET @TableName = REPLACE(@TableName, ' ', '');

	--IF CHARINDEX(' ', @TableName) > 0
 --       BEGIN
 --           -- Replace spaces with empty string and concatenate with 
'FormData'
 --           SET @TableName = CONCAT('', REPLACE(@TableName, ' ', ''));
 --       END
 --       ELSE
 --       BEGIN
 --           -- Just concatenate with 'FormData' if no space is found
 --           SET @TableName = CONCAT('', @TableName);

 --       END

  --  DECLARE @GetAttachedTableName NVARCHAR(MAX) = null;
   -- DECLARE @GetAttachedColumnName NVARCHAR(MAX) = null;

	--SELECT @FieldName FROM @TableName --  WHERE TableName = @TableName  AND FieldName = @FieldName

    -- Get the attached
 table name and column name from FormFieldsInformation
  --  SELECT
  --      @GetAttachedTableName = AttachedTable,     
		--@GetAttachedColumnName = Field5
  --  FROM FormFieldsInformation
  --  WHERE TableName = @TableName
  --    AND FieldName = @Fiel
dName;
    --@GetAttachedTableName = AttachedTable,    
 --     DECLARE @GetDropDownValue VARCHAR(MAX)= (SELECT LoadDataInDropdown FROM FormFieldsInformation   WHERE TableName = @TableName  AND FieldName = @FieldName);

	--SET @GetDropDownValue = LTRIM(@G
etDropDownValue);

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
    --DECLARE @SQL NVARCHAR(MAX);
 --   --SET @SQL = N'SELECT @DropdownDataOUT = STRING_AGG(' + QUOTENAME(@GetAttachedColumnName) + ', '','') FROM ' + QUOTENAME(@GetAttachedTableName);
	--SET @SQL = 'SELECT ID As DataValue,' + QUOTENAME(@F
ieldName) + ' As DataText FROM ' + QUOTENAME(@TableName);

 --   -- Execute the dynamic SQL and get the result
 --   EXEC sp_executesql @SQL --, N'@DropdownDataOUT NVARCHAR(MAX) OUTPUT', @DropdownDataOUT = @DropdownData OUTPUT;

--END


--EXEC [dbo].[Load
DropDownValues2]  'Restarants', 'Restaurant Name'
								

GO

