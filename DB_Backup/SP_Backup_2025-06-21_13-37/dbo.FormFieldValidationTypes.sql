CREATE PROCEDURE [dbo].[FormFieldValidationTypes]

AS

BEGIN

    SET NOCOUNT ON;

    SELECT [patternType], [pattern]  FROM ValidationPatterns where isActive=1 ;



END



GO

