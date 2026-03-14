



CREATE PROCEDURE SP_GetDropDownTableData

    @GetDropDownValue NVARCHAR(100)

AS

BEGIN

    SET NOCOUNT ON;



    SET @GetDropDownValue = LTRIM(@GetDropDownValue);



    DECLARE @GetAttachedTableName NVARCHAR(100);

    DECLARE @GetAttachedColumnName NVARCHAR(100);

    DECLARE @SQL NVARCHAR(MAX);



    SET @GetAttachedTableName = LEFT(@GetDropDownValue, CHARINDEX('.', @GetDropDownValue) - 1);

    SET @GetAttachedColumnName = SUBSTRING(@GetDropDownValue, CHARINDEX('.', @GetDropDownValue) + 1, LEN(@GetDropDownValue));



    SET @SQL = '

        SELECT ID AS DataValue, ' + QUOTENAME(@GetAttachedColumnName) + ' AS DataText 

        FROM ' + QUOTENAME(@GetAttachedTableName);



    EXEC sp_executesql @SQL;

END

GO

