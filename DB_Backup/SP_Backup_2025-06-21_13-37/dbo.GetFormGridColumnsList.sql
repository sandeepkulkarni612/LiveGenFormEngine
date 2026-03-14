CREATE PROCEDURE [dbo].[GetFormGridColumnsList]

    @TableName NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;

	
	 -- Handle table name formatting
	--SET @TableName = REPLACE(@TableName, ' ', '');



    SELECT * FROM FormGridTableInfo where  FormName = @TableName

	AND FieldName not in ('ClientCode', 'FormCode', 'IsActive', 'IsDeleted',  'UpdatedBy', 'UpdatedAt')

	order by GridPosition asc;

END;





GO

