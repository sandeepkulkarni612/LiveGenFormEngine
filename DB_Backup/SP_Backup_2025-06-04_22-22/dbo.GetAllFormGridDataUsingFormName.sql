CREATE PROCEDURE [dbo].[GetAllFormGridDataUsingFormName]

     @TableName NVARCHAR(128) ,--= 'Users Form',

     @RecordId NVARCHAR(MAX) = NULL

AS

BEGIN

    SET NOCOUNT ON;

	
		   -- Handle table name formatting
		SET @TableName = REPLACE(@TableName, ' ', '');



    BEGIN TRY

        SELECT 

            [GridPosition],[GridLabel], [InGridView],   [PipeName],

            [PipePattern], [RecordId] FROM  FormGridTableInfo   where FormName = @TableName

    END TRY

    BEGIN CATCH

        -- Error handling code here

        SELECT 

            ERROR_MESSAGE() AS ErrorMessage;

    END CATCH

END;

GO

