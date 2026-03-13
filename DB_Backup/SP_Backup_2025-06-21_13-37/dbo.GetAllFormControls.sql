CREATE PROCEDURE [dbo].[GetAllFormControls]

AS

BEGIN

    -- Set NOCOUNT ON to prevent extra result sets from interfering with SELECT statements.

    SET NOCOUNT ON;



    -- Query to retrieve all user-defined tables

    SELECT * FROM FormControls where isActive=1

       

END;
GO

